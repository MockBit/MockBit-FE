import { request } from './client';

// 커뮤니티 API. 읽기는 누구나, 글쓰기·좋아요·리포스트·팔로우는 로그인이 필요하다.
// 글: { id, content, createdAt, author: { userId, nickname, profileImageUrl }, likeCount, repostCount, liked, reposted, mine }
// 목록은 { posts | users, nextCursor }이고, nextCursor를 그대로 cursor로 넘기면 다음 쪽이 온다 (null이면 끝).

const PAGE_SIZE = 20;

const pageQuery = (cursor) => {
    const params = new URLSearchParams({ size: String(PAGE_SIZE) });
    if (cursor) params.set('cursor', cursor);
    return params;
};

// feed: 'ALL' | 'FOLLOWING', sort: 'LATEST' (Community/feedOptions.js)
export const fetchFeed = ({ feed, sort, cursor }) => {
    const params = pageQuery(cursor);
    params.set('feed', feed);
    params.set('sort', sort);
    return request(`/api/community/posts?${params}`, { errorMessage: '글을 불러오지 못했습니다.' });
};

export const fetchPost = (postId) =>
    request(`/api/community/posts/${postId}`, { errorMessage: '글을 불러오지 못했습니다.' });

export const createPost = (content) =>
    request('/api/community/posts', { method: 'POST', body: { content }, errorMessage: '글을 올리지 못했습니다.' });

export const deletePost = (postId) =>
    request(`/api/community/posts/${postId}`, { method: 'DELETE', errorMessage: '글을 삭제하지 못했습니다.' });

// on이 true면 좋아요, false면 취소: { liked, likeCount }
export const setPostLike = (postId, on) =>
    request(`/api/community/posts/${postId}/like`, {
        method: on ? 'PUT' : 'DELETE',
        errorMessage: '좋아요를 반영하지 못했습니다.',
    });

// on이 true면 리포스트, false면 취소: { reposted, repostCount }
export const setPostRepost = (postId, on) =>
    request(`/api/community/posts/${postId}/repost`, {
        method: on ? 'PUT' : 'DELETE',
        errorMessage: '리포스트를 반영하지 못했습니다.',
    });

// 프로필: { userId, nickname, profileImageUrl, postCount, followerCount, followingCount, following, me }
export const fetchCommunityProfile = (userId) =>
    request(`/api/community/users/${userId}`, { errorMessage: '프로필을 불러오지 못했습니다.' });

export const fetchUserPosts = (userId, cursor) =>
    request(`/api/community/users/${userId}/posts?${pageQuery(cursor)}`, { errorMessage: '글을 불러오지 못했습니다.' });

export const fetchUserReposts = (userId, cursor) =>
    request(`/api/community/users/${userId}/reposts?${pageQuery(cursor)}`, {
        errorMessage: '리포스트를 불러오지 못했습니다.',
    });

// on이 true면 팔로우, false면 취소: { following, followerCount }
export const setFollow = (userId, on) =>
    request(`/api/community/users/${userId}/follow`, {
        method: on ? 'PUT' : 'DELETE',
        errorMessage: '팔로우를 반영하지 못했습니다.',
    });

// 팔로워·팔로잉 목록: { users: [{ userId, nickname, profileImageUrl, following, me }], nextCursor }
export const fetchFollowers = (userId, cursor) =>
    request(`/api/community/users/${userId}/followers?${pageQuery(cursor)}`, {
        errorMessage: '팔로워를 불러오지 못했습니다.',
    });

export const fetchFollowing = (userId, cursor) =>
    request(`/api/community/users/${userId}/following?${pageQuery(cursor)}`, {
        errorMessage: '팔로잉을 불러오지 못했습니다.',
    });
