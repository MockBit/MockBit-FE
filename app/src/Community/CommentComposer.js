import React, { useContext, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import Avatar from '../Profile/Avatar';
import { createComment } from '../api/community';
import { useCommunityFailure, useSuspension } from './SuspensionContext';

// 서버 규칙: 앞뒤 공백을 뺀 1~300자.
export const COMMENT_MAX_LENGTH = 300;

// 댓글 입력칸. parentId를 주면 그 댓글의 답글 입력칸이 된다. 올린 댓글을 onCreate(댓글)로 알린다.
// 답글 입력칸은 onCancel을 주면 "취소" 버튼이 보인다. inputRef는 글 상세가 입력칸으로 커서를 옮길 때 쓴다.
const CommentComposer = ({ postId, parentId = null, initialText = '', onCreate, onCancel, inputRef }) => {
    const { isLoggedIn, profile } = useContext(AuthContext);
    const location = useLocation();
    const { suspension } = useSuspension();
    const notifyFailure = useCommunityFailure();
    const [content, setContent] = useState(initialText);
    const [submitting, setSubmitting] = useState(false);
    const isReply = parentId !== null;
    const noun = isReply ? '답글' : '댓글';

    if (!isLoggedIn) {
        return (
            <div className="comment-composer comment-composer-notice">
                <p>로그인하면 댓글을 쓸 수 있습니다.</p>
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
            <div className="comment-composer comment-composer-notice">
                <p>커뮤니티 이용이 정지된 동안에는 {noun}을 쓸 수 없습니다.</p>
            </div>
        );
    }

    const length = content.trim().length;
    const tooLong = length > COMMENT_MAX_LENGTH;
    const canSubmit = length > 0 && !tooLong && !submitting;

    const submit = async () => {
        if (!canSubmit) return;
        setSubmitting(true);
        try {
            const comment = await createComment(postId, content.trim(), parentId);
            setContent('');
            onCreate(comment);
        } catch (error) {
            console.error('댓글 올리기 오류:', error);
            notifyFailure(error);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form
            className={`comment-composer ${isReply ? 'is-reply' : ''}`}
            onSubmit={(event) => {
                event.preventDefault();
                submit();
            }}
        >
            <Avatar user={profile} size={isReply ? 28 : 32} />
            <div className="comment-composer-main">
                <textarea
                    ref={inputRef}
                    value={content}
                    rows={isReply ? 2 : 3}
                    placeholder={`${noun}을 남겨 보세요.`}
                    aria-label={`${noun} 내용`}
                    // 답글 입력칸은 "답글"을 눌러 열리므로 바로 쓸 수 있게 커서를 둔다.
                    autoFocus={isReply}
                    onChange={(event) => setContent(event.target.value)}
                    onKeyDown={(event) => {
                        // Ctrl(⌘)+Enter로 올린다.
                        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit();
                    }}
                />
                <div className="composer-footer">
                    <span className={`composer-count ${tooLong ? 'is-over' : ''}`} aria-live="polite">
                        {length.toLocaleString()} / {COMMENT_MAX_LENGTH}
                        {tooLong && ` · ${COMMENT_MAX_LENGTH}자까지 쓸 수 있습니다`}
                    </span>
                    <span className="comment-composer-buttons">
                        {onCancel && (
                            <button type="button" className="community-button ghost small" onClick={onCancel}>
                                취소
                            </button>
                        )}
                        <button type="submit" className="community-button primary small" disabled={!canSubmit}>
                            {submitting ? '올리는 중...' : `${noun} 올리기`}
                        </button>
                    </span>
                </div>
            </div>
        </form>
    );
};

export default CommentComposer;
