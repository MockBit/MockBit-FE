import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import LoadMore from './LoadMore';
import PostCard from './PostCard';
import { errorText } from './errorText';

// 글 목록과 그 상태(불러오는 중, 실패, 비어 있음). list는 usePagedList가 돌려준 값이다.
// 글이 삭제되면 onDeleted(글 id)로 알린다 (프로필의 글 수를 줄일 때 쓴다).
const PostList = ({ list, emptyText, onDeleted }) => {
    const location = useLocation();

    if (list.status === 'loading') {
        return (
            <div className="post-list" aria-busy="true" aria-label="글을 불러오는 중">
                {[0, 1, 2].map((index) => (
                    <div key={index} className="post-card post-skeleton" aria-hidden="true">
                        <span className="skeleton-avatar" />
                        <div className="post-main">
                            <span className="skeleton-line short" />
                            <span className="skeleton-line" />
                            <span className="skeleton-line medium" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    // 로그인이 풀린 채로 로그인이 필요한 목록(팔로잉)을 연 경우
    if (list.status === 'error' && list.error.status === 401) {
        return (
            <div className="community-state">
                <p>로그인한 뒤 볼 수 있습니다.</p>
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

    if (list.items.length === 0) {
        return (
            <div className="community-state">
                <p>{emptyText}</p>
            </div>
        );
    }

    const replace = (changed) =>
        list.updateItems((items) => items.map((item) => (item.id === changed.id ? changed : item)));
    const remove = (postId) => {
        list.updateItems((items) => items.filter((item) => item.id !== postId));
        if (onDeleted) onDeleted(postId);
    };

    return (
        <>
            <div className="post-list">
                {list.items.map((post) => (
                    <PostCard key={post.id} post={post} onChange={replace} onDelete={remove} />
                ))}
            </div>
            <LoadMore list={list} />
        </>
    );
};

export default PostList;
