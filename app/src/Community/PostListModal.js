import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Repeat2 } from 'lucide-react';
import Modal from '../Modal/Modal';
import { fetchUserPosts } from '../api/community';
import LoadMore from './LoadMore';
import usePagedList from './usePagedList';
import { errorText } from './errorText';
import { formatFullTime, formatRelativeTime } from './timeFormat';
import './Community.css';

const postKey = (post) => post.id;

// 한 사용자가 쓴 글의 목록 창 (내 정보의 "글" 버튼). 글을 누르면 그 글의 화면으로 간다.
const PostListModal = ({ userId, title = '쓴 글', onClose }) => {
    const fetchPage = useCallback(
        async (cursor) => {
            const data = await fetchUserPosts(userId, cursor);
            return { items: data.posts, nextCursor: data.nextCursor };
        },
        [userId]
    );
    const list = usePagedList(fetchPage, postKey);

    const renderBody = () => {
        if (list.status === 'loading') return <p className="follow-list-state">불러오는 중입니다...</p>;
        if (list.status === 'error') {
            return (
                <div className="follow-list-state" role="alert">
                    <p>{errorText(list.error)}</p>
                    <button type="button" className="community-button ghost small" onClick={list.reload}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (list.items.length === 0) return <p className="follow-list-state">아직 쓴 글이 없습니다.</p>;

        return (
            <>
                <ul className="post-list">
                    {list.items.map((post) => (
                        <li key={post.id}>
                            <Link to={`/community/posts/${post.id}`} className="post-list-item" onClick={onClose}>
                                <p className="post-list-content">{post.content}</p>
                                <span className="post-list-meta">
                                    <time dateTime={post.createdAt} title={formatFullTime(post.createdAt)}>
                                        {formatRelativeTime(post.createdAt)}
                                    </time>
                                    <span title="좋아요">
                                        <Heart size={13} aria-hidden="true" />
                                        <span className="post-list-label">좋아요</span>
                                        {post.likeCount.toLocaleString()}
                                    </span>
                                    <span title="댓글">
                                        <MessageCircle size={13} aria-hidden="true" />
                                        <span className="post-list-label">댓글</span>
                                        {post.commentCount.toLocaleString()}
                                    </span>
                                    <span title="리포스트">
                                        <Repeat2 size={13} aria-hidden="true" />
                                        <span className="post-list-label">리포스트</span>
                                        {post.repostCount.toLocaleString()}
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
                <LoadMore list={list} />
            </>
        );
    };

    return (
        <Modal title={title} onClose={onClose}>
            <div className="follow-list-body">{renderBody()}</div>
            <div className="modal-buttons">
                <button type="button" className="modal-secondary-button follow-list-close" onClick={onClose}>
                    닫기
                </button>
            </div>
        </Modal>
    );
};

export default PostListModal;
