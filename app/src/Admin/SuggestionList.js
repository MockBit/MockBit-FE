import React, { useCallback, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import LoadMore from '../Community/LoadMore';
import { errorText } from '../Community/errorText';
import { formatFullTime, formatRelativeTime } from '../Community/timeFormat';
import usePagedList from '../Community/usePagedList';
import { useToast } from '../Toast/ToastContext';
import { fetchAdminSuggestions, markSuggestionRead } from '../api/admin';
import { AdminUser, Chip } from './AdminParts';
import { SUGGESTION_STATUSES, pickStatus } from './adminLabels';

const suggestionKey = (suggestion) => suggestion.id;

const EMPTY_TEXT = {
    NEW: '읽지 않은 건의가 없습니다.',
    READ: '읽은 건의가 없습니다.',
    ALL: '들어온 건의가 없습니다.',
};

// 건의 한 건. 누르면 전문과 보낸 사람이 펼쳐지고, 읽지 않은 건의는 그때 읽음으로 바뀐다.
// 읽음으로 바뀌면 onRead(바뀐 건의)로 알린다.
const SuggestionRow = ({ suggestion, onRead }) => {
    const showToast = useToast();
    const [open, setOpen] = useState(false);
    // 읽음 처리 요청이 나가 있는 동안 다시 보내지 않는다.
    const marking = useRef(false);
    const isNew = suggestion.status === 'NEW';
    const panelId = `suggestion-panel-${suggestion.id}`;

    const toggle = async () => {
        const next = !open;
        setOpen(next);
        if (!next || !isNew || marking.current) return;
        marking.current = true;
        try {
            onRead(await markSuggestionRead(suggestion.id));
        } catch (error) {
            // 실패하면 "읽지 않음"으로 남는다. 접었다가 다시 펼치면 다시 시도한다.
            console.error('건의 읽음 처리 오류:', error);
            showToast(errorText(error), 'error');
        } finally {
            marking.current = false;
        }
    };

    const renderRead = () => {
        if (!suggestion.readAt) return <span className="admin-muted">아직 읽지 않음</span>;
        return `${formatFullTime(suggestion.readAt)} · ${suggestion.readBy ? suggestion.readBy.nickname : '탈퇴한 관리자'}`;
    };

    return (
        <li className={`suggestion-row ${open ? 'is-open' : ''}`}>
            <button
                type="button"
                className="suggestion-row-summary"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={toggle}
            >
                <span className="report-row-head">
                    <Chip>{suggestion.categoryLabel || suggestion.category}</Chip>
                    <Chip tone={isNew ? 'accent' : 'muted'}>{isNew ? '읽지 않음' : '읽음'}</Chip>
                    <span className="suggestion-row-author">
                        {suggestion.author ? suggestion.author.nickname : '탈퇴한 사용자'}
                    </span>
                    <time dateTime={suggestion.createdAt} title={formatFullTime(suggestion.createdAt)}>
                        {formatRelativeTime(suggestion.createdAt)}
                    </time>
                    <ChevronDown size={16} className="suggestion-row-chevron" aria-hidden="true" />
                </span>
                {/* 접혀 있을 때는 두 줄까지만 미리 보여 준다. */}
                {!open && <span className="report-row-snapshot">{suggestion.content}</span>}
            </button>
            {open && (
                <div id={panelId} className="suggestion-row-panel">
                    <p className="suggestion-row-content">{suggestion.content}</p>
                    <dl className="admin-dl">
                        <div>
                            <dt>보낸 사람</dt>
                            <dd>
                                <AdminUser user={suggestion.author} />
                            </dd>
                        </div>
                        <div>
                            <dt>보낸 시각</dt>
                            <dd>{formatFullTime(suggestion.createdAt)}</dd>
                        </div>
                        <div>
                            <dt>읽음</dt>
                            <dd>{renderRead()}</dd>
                        </div>
                    </dl>
                </div>
            )}
        </li>
    );
};

// 건의 목록 (최신순). 상태는 주소의 ?status=로 고른다: 읽지 않음 / 읽음 / 전체.
// newCount(아직 읽지 않은 건의 전체 수)는 관리자 화면의 탭 배지와 같이 쓰므로 바깥에서 받는다.
const SuggestionList = ({ newCount, onNewCount }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const status = pickStatus(SUGGESTION_STATUSES, searchParams.get('status'));

    const fetchPage = useCallback(
        async (cursor) => {
            const data = await fetchAdminSuggestions({ status, cursor });
            onNewCount(data.newCount);
            return { items: data.suggestions, nextCursor: data.nextCursor };
        },
        [status, onNewCount]
    );
    const list = usePagedList(fetchPage, suggestionKey);

    // 방금 읽은 건의는 "읽지 않음" 목록에서도 바로 빼지 않고 읽음으로 바꿔 둔다 (읽던 자리가 밀리지 않게).
    // 목록을 다시 받으면 그때 빠진다.
    const handleRead = (read) => {
        list.updateItems((items) => items.map((item) => (item.id === read.id ? read : item)));
        onNewCount((count) => (typeof count === 'number' ? Math.max(0, count - 1) : count));
    };

    const renderList = () => {
        if (list.status === 'loading') return <div className="community-state">건의를 불러오는 중입니다...</div>;
        if (list.status === 'error') {
            return (
                <div className="community-state" role="alert">
                    <p>{errorText(list.error)}</p>
                    <button type="button" className="community-button ghost" onClick={list.reload}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (list.items.length === 0) return <div className="community-state">{EMPTY_TEXT[status]}</div>;

        return (
            <>
                <ul className="admin-list">
                    {list.items.map((suggestion) => (
                        <SuggestionRow key={suggestion.id} suggestion={suggestion} onRead={handleRead} />
                    ))}
                </ul>
                <LoadMore list={list} />
            </>
        );
    };

    return (
        <>
            <div className="admin-filter">
                <div className="community-segment" role="group" aria-label="건의 상태">
                    {SUGGESTION_STATUSES.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={status === option.value}
                            className={status === option.value ? 'active' : ''}
                            onClick={() =>
                                setSearchParams(
                                    option === SUGGESTION_STATUSES[0]
                                        ? { tab: 'suggestions' }
                                        : { tab: 'suggestions', status: option.value }
                                )
                            }
                        >
                            {option.label}
                            {option.value === 'NEW' && typeof newCount === 'number' && (
                                <span className="admin-count">{newCount.toLocaleString()}</span>
                            )}
                        </button>
                    ))}
                </div>
            </div>
            {renderList()}
        </>
    );
};

export default SuggestionList;
