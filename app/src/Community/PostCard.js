import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Repeat2 } from 'lucide-react';
import useRequireLogin from '../Login/useRequireLogin';
import Avatar from '../Profile/Avatar';
import { useToast } from '../Toast/ToastContext';
import { deletePost, setPostLike, setPostRepost } from '../api/community';
import MoreMenu from './MoreMenu';
import ReportModal from './ReportModal';
import { useCommunityFailure } from './SuspensionContext';
import { formatFullTime, formatRelativeTime } from './timeFormat';

// 글 한 건. 좋아요·리포스트, 더보기 메뉴의 삭제(내 글)와 신고(남의 글)를 할 수 있고, 로그아웃 상태에서는 읽기만 된다.
// 글이 바뀌면 onChange(바뀐 글), 삭제되면 onDelete(글 id)로 알린다.
// 댓글 수를 누르면 글 상세로 간다. 이미 글 상세라면 onCommentClick을 넘겨 댓글 입력칸으로 보낸다.
const PostCard = ({ post, onChange, onDelete, onCommentClick }) => {
    const requireLogin = useRequireLogin();
    const showToast = useToast();
    const notifyFailure = useCommunityFailure();
    // 서버에 반영 중인 동작: 'like' | 'repost' | 'delete' | null
    const [pending, setPending] = useState(null);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [reporting, setReporting] = useState(false);
    const profilePath = `/community/users/${post.author.userId}`;
    const detailPath = `/community/posts/${post.id}`;
    // 댓글 기능이 없던 서버는 commentCount를 주지 않는다.
    const commentCount = post.commentCount ?? 0;

    // 누르자마자 화면에 반영하고, 서버가 준 값으로 맞춘다. 실패하면 되돌린다.
    const toggle = async (kind, flag, count, send) => {
        if (!requireLogin() || pending) return;
        const on = !post[flag];
        setPending(kind);
        onChange({ ...post, [flag]: on, [count]: Math.max(0, post[count] + (on ? 1 : -1)) });
        try {
            const result = await send(post.id, on);
            onChange({ ...post, [flag]: result[flag], [count]: result[count] });
        } catch (error) {
            console.error('글 반응 오류:', error);
            onChange(post);
            notifyFailure(error);
        } finally {
            setPending(null);
        }
    };

    const handleDelete = async () => {
        if (pending) return;
        setPending('delete');
        try {
            await deletePost(post.id);
            showToast('글을 삭제했습니다.', 'success');
            onDelete(post.id);
        } catch (error) {
            console.error('글 삭제 오류:', error);
            notifyFailure(error);
            setPending(null);
            setConfirmingDelete(false);
        }
    };

    const menuItems = post.mine
        ? [{ label: '삭제', danger: true, onSelect: () => setConfirmingDelete(true) }]
        : [
              {
                  label: '신고',
                  onSelect: () => {
                      if (requireLogin()) setReporting(true);
                  },
              },
          ];

    const commentLabel = `댓글 ${commentCount}개`;
    const commentBody = (
        <>
            <MessageCircle size={18} />
            <span>{commentCount.toLocaleString()}</span>
        </>
    );

    return (
        <article className="post-card">
            <Link to={profilePath} className="post-avatar" tabIndex={-1} aria-hidden="true">
                <Avatar user={post.author} size={40} />
            </Link>
            <div className="post-main">
                <header className="post-header">
                    <Link to={profilePath} className="post-author">
                        {post.author.nickname}
                    </Link>
                    <span className="post-dot" aria-hidden="true">
                        ·
                    </span>
                    <Link to={detailPath} className="post-time" title={formatFullTime(post.createdAt)}>
                        <time dateTime={post.createdAt}>{formatRelativeTime(post.createdAt)}</time>
                    </Link>
                    <MoreMenu items={menuItems} label="글 더보기" />
                </header>

                {/* 본문은 일반 텍스트다. React가 문자를 그대로 출력하므로 태그가 들어 있어도 글자로 보인다. */}
                <p className="post-content">{post.content}</p>

                <footer className="post-actions">
                    <button
                        type="button"
                        className={`post-action like ${post.liked ? 'is-on' : ''}`}
                        aria-pressed={post.liked}
                        aria-label={`좋아요 ${post.likeCount}개`}
                        onClick={() => toggle('like', 'liked', 'likeCount', setPostLike)}
                    >
                        <Heart size={18} fill={post.liked ? 'currentColor' : 'none'} />
                        <span>{post.likeCount.toLocaleString()}</span>
                    </button>
                    {onCommentClick ? (
                        <button type="button" className="post-action comment" aria-label={commentLabel} onClick={onCommentClick}>
                            {commentBody}
                        </button>
                    ) : (
                        <Link to={detailPath} className="post-action comment" aria-label={commentLabel}>
                            {commentBody}
                        </Link>
                    )}
                    <button
                        type="button"
                        className={`post-action repost ${post.reposted ? 'is-on' : ''}`}
                        aria-pressed={post.reposted}
                        aria-label={`리포스트 ${post.repostCount}개`}
                        onClick={() => toggle('repost', 'reposted', 'repostCount', setPostRepost)}
                    >
                        <Repeat2 size={18} />
                        <span>{post.repostCount.toLocaleString()}</span>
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
                    target={{ type: 'POST', id: post.id, summary: `${post.author.nickname}님의 글을 신고합니다.` }}
                    onClose={() => setReporting(false)}
                />
            )}
        </article>
    );
};

export default PostCard;
