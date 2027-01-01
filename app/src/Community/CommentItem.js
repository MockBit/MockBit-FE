import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import useRequireLogin from '../Login/useRequireLogin';
import Avatar from '../Profile/Avatar';
import { useToast } from '../Toast/ToastContext';
import { deleteComment, fetchReplies, setCommentLike } from '../api/community';
import CommentComposer from './CommentComposer';
import LoadMore from './LoadMore';
import MoreMenu from './MoreMenu';
import ReportModal from './ReportModal';
import { useCommunityFailure, useSuspension } from './SuspensionContext';
import usePagedList from './usePagedList';
import { errorText } from './errorText';
import { formatFullTime, formatRelativeTime } from './timeFormat';

const commentKey = (comment) => comment.id;

// 댓글 또는 답글 한 줄: 글쓴이, 내용, 좋아요, 답글 달기, 더보기 메뉴(내 것은 삭제, 남의 것은 신고).
// 바뀐 값은 onPatch((댓글) => 바뀐 부분)으로, 삭제는 onDeleted(댓글)로 알린다.
// 이미 지워진 댓글이었다면(COMMENT_NOT_FOUND) 화면에서도 지운다.
const CommentRow = ({ comment, isReply = false, onPatch, onDeleted, onReplyClick }) => {
    const requireLogin = useRequireLogin();
    const showToast = useToast();
    const notifyFailure = useCommunityFailure();
    const { suspension } = useSuspension();
    // 서버에 반영 중인 동작: 'like' | 'delete' | null
    const [pending, setPending] = useState(null);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [reporting, setReporting] = useState(false);
    const profilePath = `/community/users/${comment.author.userId}`;

    const handleFailure = (error) => {
        notifyFailure(error);
        if (error.code === 'COMMENT_NOT_FOUND') onDeleted(comment);
    };

    // 누르자마자 화면에 반영하고, 서버가 준 값으로 맞춘다. 실패하면 되돌린다.
    const toggleLike = async () => {
        if (!requireLogin() || pending) return;
        const on = !comment.liked;
        const before = { liked: comment.liked, likeCount: comment.likeCount };
        setPending('like');
        onPatch((current) => ({ liked: on, likeCount: Math.max(0, current.likeCount + (on ? 1 : -1)) }));
        try {
            const result = await setCommentLike(comment.id, on);
            onPatch(() => ({ liked: result.liked, likeCount: result.likeCount }));
        } catch (error) {
            console.error('댓글 좋아요 오류:', error);
            onPatch(() => before);
            handleFailure(error);
        } finally {
            setPending(null);
        }
    };

    const handleDelete = async () => {
        if (pending) return;
        setPending('delete');
        try {
            await deleteComment(comment.id);
            showToast(`${isReply ? '답글' : '댓글'}을 삭제했습니다.`, 'success');
            onDeleted(comment);
        } catch (error) {
            console.error('댓글 삭제 오류:', error);
            setPending(null);
            setConfirmingDelete(false);
            handleFailure(error);
        }
    };

    const menuItems = comment.mine
        ? [{ label: '삭제', danger: true, onSelect: () => setConfirmingDelete(true) }]
        : [
              {
                  label: '신고',
                  onSelect: () => {
                      if (requireLogin()) setReporting(true);
                  },
              },
          ];

    return (
        <div className={`comment-row ${isReply ? 'is-reply' : ''}`}>
            <Link to={profilePath} className="comment-avatar" tabIndex={-1} aria-hidden="true">
                <Avatar user={comment.author} size={isReply ? 28 : 32} />
            </Link>
            <div className="comment-main">
                <header className="post-header">
                    <Link to={profilePath} className="post-author">
                        {comment.author.nickname}
                    </Link>
                    <span className="post-dot" aria-hidden="true">
                        ·
                    </span>
                    <time className="post-time" dateTime={comment.createdAt} title={formatFullTime(comment.createdAt)}>
                        {formatRelativeTime(comment.createdAt)}
                    </time>
                    <MoreMenu items={menuItems} label={`${isReply ? '답글' : '댓글'} 더보기`} />
                </header>

                <p className="comment-content">{comment.content}</p>

                <footer className="post-actions">
                    <button
                        type="button"
                        className={`post-action like ${comment.liked ? 'is-on' : ''}`}
                        aria-pressed={comment.liked}
                        aria-label={`좋아요 ${comment.likeCount}개`}
                        onClick={toggleLike}
                    >
                        <Heart size={16} fill={comment.liked ? 'currentColor' : 'none'} />
                        <span>{comment.likeCount.toLocaleString()}</span>
                    </button>
                    <button
                        type="button"
                        className="post-action reply"
                        disabled={Boolean(suspension)}
                        title={suspension ? '커뮤니티 이용이 정지된 동안에는 답글을 쓸 수 없습니다.' : undefined}
                        onClick={() => {
                            if (requireLogin()) onReplyClick(comment);
                        }}
                    >
                        답글 달기
                    </button>

                    {confirmingDelete && (
                        <span className="post-delete-confirm">
                            <button type="button" className="post-action danger" disabled={pending === 'delete'} onClick={handleDelete}>
                                삭제 확인
                            </button>
                            <button type="button" className="post-action" onClick={() => setConfirmingDelete(false)}>
                                아니오
                            </button>
                        </span>
                    )}
                </footer>
            </div>

            {reporting && (
                <ReportModal
                    target={{
                        type: 'COMMENT',
                        id: comment.id,
                        summary: `${comment.author.nickname}님의 ${isReply ? '답글' : '댓글'}을 신고합니다.`,
                    }}
                    onClose={() => setReporting(false)}
                />
            )}
        </div>
    );
};

// 댓글 한 건과 그 답글들. 답글은 "답글 N개 보기"를 눌렀을 때 불러온다 (등록순).
// 댓글이 바뀌면 onPatch, 지워지면 onDeleted(댓글), 댓글+답글 수가 달라지면 onCountChange(변화량)로 알린다.
const CommentItem = ({ comment, postId, onPatch, onDeleted, onCountChange }) => {
    const [expanded, setExpanded] = useState(false);
    // 답글 입력칸: null이면 닫힘. { key, initialText }면 열림 (답글에 답하면 그 사람 닉네임을 미리 적어 둔다).
    const [replying, setReplying] = useState(null);
    // 방금 쓴 답글. 답글을 끝까지 받지 않았어도 바로 보이도록 받은 답글 아래에 둔다.
    const [written, setWritten] = useState([]);

    const fetchPage = useCallback(
        async (cursor) => {
            const data = await fetchReplies(comment.id, cursor);
            return { items: data.comments, nextCursor: data.nextCursor };
        },
        [comment.id]
    );
    const replies = usePagedList(fetchPage, commentKey, expanded);
    const loadedIds = new Set(replies.items.map(commentKey));
    const extra = written.filter((reply) => !loadedIds.has(reply.id));

    const collapse = () => {
        setExpanded(false);
        // 다시 펼치면 서버에서 새로 받으므로 따로 들고 있던 답글은 비운다.
        setWritten([]);
    };

    const handleReplyClick = (target) => {
        setReplying({
            key: target.id,
            // 답글에 답하는 경우 누구에게 하는 말인지 알 수 있게 닉네임을 적어 둔다.
            initialText: target.id === comment.id ? '' : `@${target.author.nickname} `,
        });
    };

    const handleReplyCreated = (reply) => {
        setWritten((prev) => [...prev, reply]);
        setReplying(null);
        setExpanded(true);
        onPatch((current) => ({ replyCount: current.replyCount + 1 }));
        onCountChange(1);
    };

    const patchReply = (replyId, patch) => {
        const apply = (items) => items.map((item) => (item.id === replyId ? { ...item, ...patch(item) } : item));
        replies.updateItems(apply);
        setWritten(apply);
    };

    const removeReply = (reply) => {
        const without = (items) => items.filter((item) => item.id !== reply.id);
        replies.updateItems(without);
        setWritten(without);
        onPatch((current) => ({ replyCount: Math.max(0, current.replyCount - 1) }));
        onCountChange(-1);
    };

    const renderReplies = () => {
        if (!expanded) return null;
        if (replies.status === 'loading') return <p className="comment-state">답글을 불러오는 중입니다...</p>;
        if (replies.status === 'error') {
            return (
                <div className="comment-state" role="alert">
                    <span>{errorText(replies.error)}</span>
                    <button type="button" className="post-action" onClick={replies.reload}>
                        다시 시도
                    </button>
                </div>
            );
        }
        return (
            <>
                {replies.items.map((reply) => (
                    <CommentRow
                        key={reply.id}
                        comment={reply}
                        isReply
                        onPatch={(patch) => patchReply(reply.id, patch)}
                        onDeleted={removeReply}
                        onReplyClick={handleReplyClick}
                    />
                ))}
                <LoadMore list={replies} auto={false} small label="답글 더 보기" />
            </>
        );
    };

    return (
        <li className="comment-item">
            <CommentRow comment={comment} onPatch={onPatch} onDeleted={onDeleted} onReplyClick={handleReplyClick} />

            <div className="comment-replies">
                {comment.replyCount > 0 && (
                    <button
                        type="button"
                        className="comment-toggle"
                        aria-expanded={expanded}
                        onClick={() => (expanded ? collapse() : setExpanded(true))}
                    >
                        {expanded ? '답글 숨기기' : `답글 ${comment.replyCount.toLocaleString()}개 보기`}
                    </button>
                )}

                {renderReplies()}

                {expanded &&
                    extra.map((reply) => (
                        <CommentRow
                            key={reply.id}
                            comment={reply}
                            isReply
                            onPatch={(patch) => patchReply(reply.id, patch)}
                            onDeleted={removeReply}
                            onReplyClick={handleReplyClick}
                        />
                    ))}

                {replying && (
                    <CommentComposer
                        // 다른 답글에 답하기로 바꾸면 입력칸을 새로 연다.
                        key={replying.key}
                        postId={postId}
                        parentId={comment.id}
                        initialText={replying.initialText}
                        onCreate={handleReplyCreated}
                        onCancel={() => setReplying(null)}
                    />
                )}
            </div>
        </li>
    );
};

export default CommentItem;
