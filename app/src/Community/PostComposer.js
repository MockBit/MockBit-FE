import React, { useContext, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import Avatar from '../Profile/Avatar';
import { createPost } from '../api/community';
import { useCommunityFailure, useSuspension } from './SuspensionContext';

// 서버 규칙: 앞뒤 공백을 뺀 1~500자.
export const POST_MAX_LENGTH = 500;

// 글쓰기 칸. 로그아웃 상태에서는 로그인 안내를, 커뮤니티 이용이 정지된 동안에는 쓸 수 없다는 안내를 보여 준다.
// 올린 글을 onCreate(글)로 알린다.
const PostComposer = ({ onCreate }) => {
    const { isLoggedIn, profile } = useContext(AuthContext);
    const location = useLocation();
    const { suspension } = useSuspension();
    const notifyFailure = useCommunityFailure();
    const [content, setContent] = useState('');
    const [submitting, setSubmitting] = useState(false);

    if (!isLoggedIn) {
        return (
            <div className="composer composer-guest">
                <p>로그인하면 글을 쓰고 좋아요·리포스트·팔로우를 할 수 있습니다.</p>
                <Link
                    to="/login"
                    state={{ from: location.pathname + location.search }}
                    className="community-button primary small"
                >
                    로그인
                </Link>
            </div>
        );
    }

    if (suspension) {
        return (
            <div className="composer composer-guest">
                <p>커뮤니티 이용이 정지된 동안에는 글을 쓸 수 없습니다.</p>
            </div>
        );
    }

    const length = content.trim().length;
    const tooLong = length > POST_MAX_LENGTH;
    const canSubmit = length > 0 && !tooLong && !submitting;

    const submit = async () => {
        if (!canSubmit) return;
        setSubmitting(true);
        try {
            const post = await createPost(content.trim());
            setContent('');
            onCreate(post);
        } catch (error) {
            console.error('글 올리기 오류:', error);
            notifyFailure(error);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form
            className="composer"
            onSubmit={(event) => {
                event.preventDefault();
                submit();
            }}
        >
            <Avatar user={profile} size={40} />
            <div className="composer-main">
                <textarea
                    value={content}
                    rows={3}
                    placeholder="오늘의 매매, 시장 생각을 나눠 보세요."
                    aria-label="글 내용"
                    onChange={(event) => setContent(event.target.value)}
                    onKeyDown={(event) => {
                        // Ctrl(⌘)+Enter로 올린다.
                        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit();
                    }}
                />
                <div className="composer-footer">
                    <span className={`composer-count ${tooLong ? 'is-over' : ''}`} aria-live="polite">
                        {length.toLocaleString()} / {POST_MAX_LENGTH}
                        {tooLong && ' · 500자까지 쓸 수 있습니다'}
                    </span>
                    <button type="submit" className="community-button primary small" disabled={!canSubmit}>
                        {submitting ? '올리는 중...' : '올리기'}
                    </button>
                </div>
            </div>
        </form>
    );
};

export default PostComposer;
