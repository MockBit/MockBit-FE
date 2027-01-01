import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Repeat2, Trash2 } from 'lucide-react';
import useRequireLogin from '../Login/useRequireLogin';
import Avatar from '../Profile/Avatar';
import { useToast } from '../Toast/ToastContext';
import { deletePost, setPostLike, setPostRepost } from '../api/community';
import { errorText } from './errorText';
import { formatFullTime, formatRelativeTime } from './timeFormat';

// 글 한 건. 좋아요·리포스트·삭제(내 글)를 할 수 있고, 로그아웃 상태에서는 읽기만 된다.
// 글이 바뀌면 onChange(바뀐 글), 삭제되면 onDelete(글 id)로 알린다.
const PostCard = ({ post, onChange, onDelete }) => {
    const requireLogin = useRequireLogin();
    const showToast = useToast();
    // 서버에 반영 중인 동작: 'like' | 'repost' | 'delete' | null
    const [pending, setPending] = useState(null);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const profilePath = `/community/users/${post.author.userId}`;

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
            showToast(errorText(error), 'error');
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
            showToast(errorText(error), 'error');
            setPending(null);
            setConfirmingDelete(false);
        }
    };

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
                    <Link to={`/community/posts/${post.id}`} className="post-time" title={formatFullTime(post.createdAt)}>
                        <time dateTime={post.createdAt}>{formatRelativeTime(post.createdAt)}</time>
                    </Link>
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

                    {post.mine &&
                        (confirmingDelete ? (
                            <span className="post-delete-confirm">
                                <button type="button" className="post-action danger" disabled={pending === 'delete'} onClick={handleDelete}>
                                    삭제 확인
                                </button>
                                <button type="button" className="post-action" onClick={() => setConfirmingDelete(false)}>
                                    아니오
                                </button>
                            </span>
                        ) : (
                            <button
                                type="button"
                                className="post-action delete"
                                aria-label="글 삭제"
                                title="글 삭제"
                                onClick={() => setConfirmingDelete(true)}
                            >
                                <Trash2 size={17} />
                            </button>
                        ))}
                </footer>
            </div>
        </article>
    );
};

export default PostCard;
