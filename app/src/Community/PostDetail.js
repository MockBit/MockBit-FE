import React, { useContext, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AuthContext } from '../Login/AuthContext';
import { fetchPost } from '../api/community';
import PostCard from './PostCard';
import { errorText } from './errorText';
import './Community.css';

// 글 한 건만 보는 화면: /community/posts/:postId (글의 시각을 누르면 온다)
const PostDetail = () => {
    const { postId } = useParams();
    const navigate = useNavigate();
    const { authChecked } = useContext(AuthContext);
    // { status: 'loading' | 'ready' | 'error', post, error }
    const [state, setState] = useState({ status: 'loading', post: null, error: null });
    const [retryCount, setRetryCount] = useState(0);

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

            {state.status === 'ready' ? (
                <div className="post-list">
                    <PostCard
                        post={state.post}
                        onChange={(post) => setState({ status: 'ready', post, error: null })}
                        onDelete={() => navigate('/community')}
                    />
                </div>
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
