import React, { useCallback, useContext } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import { fetchFeed } from '../api/community';
import PostComposer from './PostComposer';
import PostList from './PostList';
import { SuspensionBanner } from './SuspensionContext';
import usePagedList from './usePagedList';
import { DEFAULT_FEED, DEFAULT_SORT, FEEDS, SORTS, pickOption } from './feedOptions';
import './Community.css';

const postKey = (post) => post.id;

const EMPTY_TEXT = {
    ALL: '아직 글이 없습니다. 첫 글을 남겨 보세요.',
    FOLLOWING: '팔로우한 사용자의 글이 여기에 보입니다. 랭킹이나 전체 글에서 닉네임을 눌러 팔로우해 보세요.',
};

// 커뮤니티 피드: /community?feed=FOLLOWING&sort=LATEST
// 누구나 읽을 수 있고, 글쓰기·좋아요·리포스트·팔로우는 로그인이 필요하다.
const Community = () => {
    const { isLoggedIn, authChecked } = useContext(AuthContext);
    const [searchParams, setSearchParams] = useSearchParams();
    const feed = pickOption(FEEDS, searchParams.get('feed'));
    const sort = pickOption(SORTS, searchParams.get('sort'));
    const needsLogin = authChecked && !isLoggedIn && Boolean(FEEDS.find((option) => option.value === feed).requiresLogin);

    const fetchPage = useCallback(
        async (cursor) => {
            const data = await fetchFeed({ feed, sort, cursor });
            return { items: data.posts, nextCursor: data.nextCursor };
        },
        [feed, sort]
    );
    // 로그인 여부를 확인하기 전에는 받지 않는다 (좋아요 여부 등이 로그인 상태에 따라 달라진다).
    const list = usePagedList(fetchPage, postKey, authChecked && !needsLogin);

    // 기본값은 주소에 넣지 않는다.
    const select = (next) => {
        const merged = { feed, sort, ...next };
        const params = {};
        if (merged.feed !== DEFAULT_FEED) params.feed = merged.feed;
        if (merged.sort !== DEFAULT_SORT) params.sort = merged.sort;
        setSearchParams(params);
    };

    // 새 글은 전체 글 맨 위에 넣는다. 다른 탭에서 썼으면 전체 탭으로 옮겨 보여 준다.
    const handleCreate = (post) => {
        if (feed === DEFAULT_FEED && sort === DEFAULT_SORT && list.status === 'ready') {
            list.updateItems((items) => [post, ...items]);
        } else if (feed === DEFAULT_FEED && sort === DEFAULT_SORT) {
            list.reload();
        } else {
            select({ feed: DEFAULT_FEED, sort: DEFAULT_SORT });
        }
    };

    return (
        <div className="community-page">
            <h2 className="community-title">커뮤니티</h2>
            <p className="community-note">모의투자 이야기를 나누는 곳입니다. 글은 누구나 읽을 수 있습니다.</p>

            <SuspensionBanner />
            <PostComposer onCreate={handleCreate} />

            <div className="community-toolbar">
                <div className="community-tabs" role="tablist" aria-label="피드 종류">
                    {FEEDS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="tab"
                            aria-selected={feed === option.value}
                            className={feed === option.value ? 'active' : ''}
                            onClick={() => select({ feed: option.value })}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
                {SORTS.length > 1 && (
                    <div className="community-segment" role="group" aria-label="정렬">
                        {SORTS.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                aria-pressed={sort === option.value}
                                className={sort === option.value ? 'active' : ''}
                                onClick={() => select({ sort: option.value })}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {needsLogin ? (
                <div className="community-state">
                    <p>팔로잉 글은 로그인한 뒤 볼 수 있습니다.</p>
                    <Link to="/login" state={{ from: `/community?feed=${feed}` }} className="community-button primary small">
                        로그인
                    </Link>
                </div>
            ) : (
                <PostList list={list} emptyText={EMPTY_TEXT[feed] || EMPTY_TEXT.ALL} />
            )}
        </div>
    );
};

export default Community;
