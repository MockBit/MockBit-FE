import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadMore from '../Community/LoadMore';
import { errorText } from '../Community/errorText';
import { formatFullTime, formatRelativeTime } from '../Community/timeFormat';
import usePagedList from '../Community/usePagedList';
import { AuthContext } from '../Login/AuthContext';
import { useToast } from '../Toast/ToastContext';
import { createSuggestion, fetchMySuggestions, fetchSuggestionCategories } from '../api/suggestions';
import '../Account/MyAccount.css';
import '../Community/Community.css';
import './Suggestion.css';

const SUGGESTIONS_PATH = '/suggestions';

// 목록에서 이보다 긴 건의는 줄여 보여 주고 "전체 보기"로 펼친다.
const LONG_CONTENT_LENGTH = 300;
const LONG_CONTENT_LINES = 6;

const suggestionKey = (suggestion) => suggestion.id;

const isLong = (content) => content.length > LONG_CONTENT_LENGTH || content.split('\n').length > LONG_CONTENT_LINES;

// 건의 보내기 폼. 종류와 글자 수 제한은 서버가 준 값을 그대로 쓴다. 보내고 나면 onSent를 부른다.
const SuggestionForm = ({ onSent }) => {
    const showToast = useToast();
    // { status: 'loading' | 'ready' | 'error', categories, maxContentLength, dailyLimit, message }
    const [options, setOptions] = useState({ status: 'loading', categories: [], message: '' });
    const [retryCount, setRetryCount] = useState(0);
    const [category, setCategory] = useState(null);
    const [content, setContent] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        let cancelled = false;
        setOptions({ status: 'loading', categories: [], message: '' });
        fetchSuggestionCategories()
            .then((data) => {
                if (cancelled) return;
                const categories = data && Array.isArray(data.categories) ? data.categories : [];
                setOptions({
                    status: 'ready',
                    categories,
                    maxContentLength: data.maxContentLength,
                    dailyLimit: data.dailyLimit,
                    message: '',
                });
                // 첫 번째 종류를 골라 둔다. 이미 골랐으면 그대로 둔다.
                setCategory((current) => current || (categories.length > 0 ? categories[0].code : null));
            })
            .catch((error) => {
                console.error('건의 종류 조회 오류:', error);
                if (!cancelled) setOptions({ status: 'error', categories: [], message: errorText(error) });
            });
        return () => {
            cancelled = true;
        };
    }, [retryCount]);

    // 서버가 앞뒤 공백을 뺀 길이로 세므로 화면도 그렇게 센다.
    const trimmed = content.trim();
    const max = options.maxContentLength;
    const over = typeof max === 'number' && trimmed.length > max;

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submitting || !category || trimmed.length === 0 || over) return;
        setSubmitting(true);
        try {
            await createSuggestion({ category, content: trimmed });
            setContent('');
            showToast('건의를 보냈습니다. 관리자가 확인하면 "확인됨"으로 바뀝니다.', 'success');
            onSent();
        } catch (error) {
            console.error('건의 보내기 오류:', error);
            showToast(errorText(error), 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (options.status === 'loading') return <p className="myinfo-hint">불러오는 중입니다...</p>;
    if (options.status === 'error' || options.categories.length === 0) {
        return (
            <div className="myinfo-state" role="alert">
                <p>{options.message || '지금은 건의를 보낼 수 없습니다.'}</p>
                <button
                    type="button"
                    className="myinfo-button secondary small"
                    onClick={() => setRetryCount((count) => count + 1)}
                >
                    다시 시도
                </button>
            </div>
        );
    }

    return (
        <form className="myinfo-form" onSubmit={handleSubmit} noValidate>
            <fieldset className="suggestion-categories">
                <legend>종류</legend>
                <div className="suggestion-category-list">
                    {options.categories.map((item) => (
                        <label
                            key={item.code}
                            className={`suggestion-category ${category === item.code ? 'is-selected' : ''}`}
                        >
                            <input
                                type="radio"
                                name="suggestion-category"
                                value={item.code}
                                checked={category === item.code}
                                disabled={submitting}
                                onChange={() => setCategory(item.code)}
                            />
                            <span>{item.label}</span>
                        </label>
                    ))}
                </div>
            </fieldset>

            <div className="myinfo-field">
                <label htmlFor="suggestion-content">내용</label>
                <textarea
                    id="suggestion-content"
                    rows={6}
                    value={content}
                    disabled={submitting}
                    placeholder="필요한 기능이나 불편했던 점을 적어 주세요."
                    aria-describedby="suggestion-count"
                    aria-invalid={over}
                    onChange={(event) => setContent(event.target.value)}
                />
                <p id="suggestion-count" className={`suggestion-count ${over ? 'error' : ''}`}>
                    {over && <span>글자 수를 넘었습니다. </span>}
                    {trimmed.length.toLocaleString()}
                    {typeof max === 'number' && `/${max.toLocaleString()}`}
                </p>
            </div>

            {typeof options.dailyLimit === 'number' && (
                <p className="myinfo-hint">하루에 {options.dailyLimit.toLocaleString()}건까지 보낼 수 있습니다.</p>
            )}
            <button
                type="submit"
                className="myinfo-button"
                disabled={submitting || !category || trimmed.length === 0 || over}
            >
                {submitting ? '보내는 중...' : '보내기'}
            </button>
        </form>
    );
};

// 내가 보낸 건의 한 건. 긴 내용은 줄여 두고 "전체 보기"로 펼친다.
const MySuggestion = ({ suggestion }) => {
    const [open, setOpen] = useState(false);
    const long = isLong(suggestion.content);
    const read = suggestion.status === 'READ';

    return (
        <li>
            <div className="suggestion-item-head">
                <span className="suggestion-chip">{suggestion.categoryLabel}</span>
                <span
                    className={`suggestion-chip ${read ? 'is-read' : 'is-new'}`}
                    title={read && suggestion.readAt ? `${formatFullTime(suggestion.readAt)}에 확인` : undefined}
                >
                    {read ? '확인됨' : '확인 전'}
                </span>
                <time dateTime={suggestion.createdAt} title={formatFullTime(suggestion.createdAt)}>
                    {formatRelativeTime(suggestion.createdAt)}
                </time>
            </div>
            <p className={`suggestion-item-content ${long && !open ? 'is-clamped' : ''}`}>{suggestion.content}</p>
            {long && (
                <button
                    type="button"
                    className="myinfo-button text small suggestion-item-toggle"
                    aria-expanded={open}
                    onClick={() => setOpen((value) => !value)}
                >
                    {open ? '접기' : '전체 보기'}
                </button>
            )}
        </li>
    );
};

// 내가 보낸 건의 목록 (최신순). list는 usePagedList가 돌려준 값.
const MySuggestions = ({ list }) => {
    if (list.status === 'loading') return <p className="myinfo-hint">불러오는 중입니다...</p>;
    if (list.status === 'error') {
        return (
            <div className="myinfo-state" role="alert">
                <p>{errorText(list.error)}</p>
                <button type="button" className="myinfo-button secondary small" onClick={list.reload}>
                    다시 시도
                </button>
            </div>
        );
    }
    if (list.items.length === 0) return <p className="myinfo-hint">아직 보낸 건의가 없습니다.</p>;

    return (
        <>
            <ul className="suggestion-list">
                {list.items.map((suggestion) => (
                    <MySuggestion key={suggestion.id} suggestion={suggestion} />
                ))}
            </ul>
            <LoadMore list={list} small />
        </>
    );
};

// 건의하기 화면 (/suggestions): 건의 보내기와 내가 보낸 건의. 로그인한 사용자만 쓴다.
const SuggestionPage = () => {
    const { isLoggedIn, authChecked } = useContext(AuthContext);
    // usePagedList는 enabled가 undefined면 켜진 것으로 보므로 반드시 true/false로 넘긴다.
    const loggedIn = Boolean(authChecked && isLoggedIn);

    const fetchPage = useCallback(async (cursor) => {
        const data = await fetchMySuggestions(cursor);
        return { items: data.suggestions, nextCursor: data.nextCursor };
    }, []);
    const list = usePagedList(fetchPage, suggestionKey, loggedIn);

    const renderBody = () => {
        if (!authChecked) return <div className="myinfo-state">로그인 상태를 확인하는 중입니다...</div>;
        if (!isLoggedIn) {
            return (
                <div className="myinfo-card myinfo-state">
                    <p>로그인 후 건의를 보낼 수 있습니다.</p>
                    {/* 로그인을 마치면 이 화면으로 돌아온다. */}
                    <Link to="/login" state={{ from: SUGGESTIONS_PATH }} className="myinfo-button">
                        로그인하기
                    </Link>
                </div>
            );
        }
        return (
            <>
                <section className="myinfo-card" aria-labelledby="suggestion-form-title">
                    <h3 id="suggestion-form-title">건의 보내기</h3>
                    <SuggestionForm onSent={list.reload} />
                </section>
                <section className="myinfo-card" aria-labelledby="suggestion-list-title">
                    <h3 id="suggestion-list-title">내가 보낸 건의</h3>
                    <MySuggestions list={list} />
                </section>
            </>
        );
    };

    return (
        <div className="myinfo-page suggestion-page">
            <h2 className="myinfo-title">건의하기</h2>
            <p className="suggestion-intro">
                필요한 기능, 오류, 불편한 점을 알려 주세요. 보낸 건의는 관리자가 읽습니다.
            </p>
            {renderBody()}
        </div>
    );
};

export default SuggestionPage;
