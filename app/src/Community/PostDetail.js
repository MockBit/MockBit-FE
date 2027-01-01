import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AuthContext } from '../Login/AuthContext';
import { fetchPost } from '../api/community';
import CommentSection from './CommentSection';
import PostCard from './PostCard';
import { SuspensionBanner } from './SuspensionContext';
import { errorText } from './errorText';
import './Community.css';

// 글 상세: /community/posts/:postId (글의 시각이나 댓글 수를 누르면 온다). 글 아래에 댓글이 이어진다.
const PostDetail = () => {
    const { postId } = useParams();
    const navigate = useNavigate();
    const { authChecked } = useContext(AuthContext);
    // { status: 'loading' | 'ready' | 'error', post, error }
    const [state, setState] = useState({ status: 'loading', post: null, error: null });
    const [retryCount, setRetryCount] = useState(0);
    const commentInput = useRef(null);

    useEffect(() => {
        if (!authChecked) return undefined;
        let cancelled = false;
        setState({ status: 'loading', post: null, error: null });
        fetchPost(postId)
            .then((post) => {
                if (!cancelled) setState({ status: 'ready', post, error: null });
            })
            .catch((error) => {
                console.error('글 조회 오류:', error);
                if (!cancelled) setState({ status: 'error', post: null, error });
            });
        return () => {
            cancelled = true;
        };
    }, [postId, authChecked, retryCount]);

    // 없는 글이거나, 주소의 글 번호가 숫자가 아닌 경우(REQUEST_NOT_READABLE)
    const notFound = state.error && ['POST_NOT_FOUND', 'REQUEST_NOT_READABLE'].includes(state.error.code);

    return (
        <div className="community-page">
            <Link to="/community" className="community-back">
                <ArrowLeft size={16} /> 커뮤니티
            </Link>

            <SuspensionBanner />

            {state.status === 'ready' ? (
                <>
                    <div className="post-list">
                        <PostCard
                            post={state.post}
                            // 댓글 수는 이 화면이 따로 고치므로, 글 카드가 알려 온 값으로 덮어쓰지 않는다.
                            onChange={(post) =>
                                setState((prev) => ({
                                    ...prev,
                                    post: { ...post, commentCount: prev.post.commentCount },
                                }))
                            }
                            onDelete={() => navigate('/community')}
                            onCommentClick={() => {
                                if (commentInput.current) commentInput.current.focus();
                            }}
                        />
                    </div>
                    <CommentSection
                        postId={state.post.id}
                        count={state.post.commentCount ?? 0}
                        inputRef={commentInput}
                        onCountChange={(delta) =>
                            setState((prev) => ({
                                ...prev,
                                post: { ...prev.post, commentCount: Math.max(0, (prev.post.commentCount ?? 0) + delta) },
                            }))
                        }
                    />
                </>
            ) : (
                <div className="community-state" role={state.status === 'error' ? 'alert' : undefined}>
                    {state.status === 'loading' ? (
                        <p>글을 불러오는 중입니다...</p>
                    ) : (
                        <>
                            <p>{notFound ? '글을 찾을 수 없습니다. 삭제된 글일 수 있습니다.' : errorText(state.error)}</p>
                            {!notFound && (
                                <button
                                    type="button"
                                    className="community-button ghost"
                                    onClick={() => setRetryCount((count) => count + 1)}
                                >
                                    다시 시도
                                </button>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default PostDetail;
