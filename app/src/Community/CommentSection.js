import React, { useCallback, useContext, useState } from 'react';
import { AuthContext } from '../Login/AuthContext';
import { fetchComments } from '../api/community';
import CommentComposer from './CommentComposer';
import CommentItem from './CommentItem';
import LoadMore from './LoadMore';
import usePagedList from './usePagedList';
import { errorText } from './errorText';

const commentKey = (comment) => comment.id;

// 글 상세의 댓글 영역: 댓글 목록(등록순), 답글, 댓글 입력칸.
// count는 글의 댓글+답글 수. 수가 달라지면 onCountChange(변화량)로 알린다.
// inputRef는 댓글 입력칸. 글 카드의 댓글 수를 누르면 이 칸으로 커서를 옮긴다.
const CommentSection = ({ postId, count, onCountChange, inputRef }) => {
    const { authChecked } = useContext(AuthContext);
    const fetchPage = useCallback(
        async (cursor) => {
            const data = await fetchComments(postId, cursor);
            return { items: data.comments, nextCursor: data.nextCursor };
        },
        [postId]
    );
    // 로그인 여부를 확인하기 전에는 받지 않는다 (좋아요 여부, 내 댓글 여부가 로그인 상태에 따라 달라진다).
    const list = usePagedList(fetchPage, commentKey, authChecked);
    // 방금 쓴 댓글. 목록을 끝까지 받지 않았어도 바로 보이도록 받은 댓글 아래, 입력칸 위에 둔다.
    const [written, setWritten] = useState([]);

    const loadedIds = new Set(list.items.map(commentKey));
    const extra = written.filter((comment) => !loadedIds.has(comment.id));

    const handleCreate = (comment) => {
        setWritten((prev) => [...prev, comment]);
        onCountChange(1);
    };

    const patchComment = (commentId, patch) => {
        const apply = (items) => items.map((item) => (item.id === commentId ? { ...item, ...patch(item) } : item));
        list.updateItems(apply);
        setWritten(apply);
    };

    const removeComment = (comment) => {
        const without = (items) => items.filter((item) => item.id !== comment.id);
        list.updateItems(without);
        setWritten(without);
        // 댓글을 지우면 그 답글도 함께 지워진다.
        onCountChange(-(1 + comment.replyCount));
    };

    const renderItems = (items) => (
        <ul className="comment-list">
            {items.map((comment) => (
                <CommentItem
                    key={comment.id}
                    comment={comment}
                    postId={postId}
                    onPatch={(patch) => patchComment(comment.id, patch)}
                    onDeleted={removeComment}
                    onCountChange={onCountChange}
                />
            ))}
        </ul>
    );

    const renderList = () => {
        if (list.status === 'loading') return <p className="comment-state">댓글을 불러오는 중입니다...</p>;
        if (list.status === 'error') {
            return (
                <div className="comment-state" role="alert">
                    <span>{errorText(list.error)}</span>
                    <button type="button" className="post-action" onClick={list.reload}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (list.items.length === 0 && extra.length === 0) {
            return <p className="comment-state">아직 댓글이 없습니다. 첫 댓글을 남겨 보세요.</p>;
        }
        // 끝까지 받았으면 방금 쓴 댓글을 목록 끝에 잇고, 아직 남았으면 "댓글 더 보기" 아래에 따로 둔다.
        if (!list.hasMore) return renderItems([...list.items, ...extra]);
        return (
            <>
                {renderItems(list.items)}
                <LoadMore list={list} auto={false} small label="댓글 더 보기" />
                {extra.length > 0 && renderItems(extra)}
            </>
        );
    };

    return (
        <section className="comment-section" aria-label="댓글">
            <h3 className="comment-title">
                댓글 <span>{count.toLocaleString()}</span>
            </h3>
            {renderList()}
            <CommentComposer postId={postId} onCreate={handleCreate} inputRef={inputRef} />
        </section>
    );
};

export default CommentSection;
