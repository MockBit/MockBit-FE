import { request } from './client';

// 커뮤니티 API. 읽기는 누구나, 글·댓글 쓰기와 좋아요·리포스트·팔로우·신고는 로그인이 필요하다.
// 글: { id, content, createdAt, author: { userId, nickname, profileImageUrl }, likeCount, repostCount, commentCount,
//       liked, reposted, mine }
// 댓글: { id, postId, parentId(답글이면 부모 댓글 번호, 아니면 null), content, createdAt, author, likeCount, liked,
//         replyCount(답글이면 0), mine }
// 목록은 { posts | users | comments, nextCursor }이고, nextCursor를 그대로 cursor로 넘기면 다음 쪽이 온다 (null이면 끝).
// 커뮤니티 이용이 정지된 동안에는 쓰기·좋아요·리포스트·팔로우가 403 COMMUNITY_SUSPENDED로 거절된다.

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

// ---- 댓글·답글 ----
// 글의 댓글(답글 제외)을 등록순으로 받는다.
export const fetchComments = (postId, cursor) =>
    request(`/api/community/posts/${postId}/comments?${pageQuery(cursor)}`, {
        errorMessage: '댓글을 불러오지 못했습니다.',
    });

// 댓글의 답글을 등록순으로 받는다.
export const fetchReplies = (commentId, cursor) =>
    request(`/api/community/comments/${commentId}/replies?${pageQuery(cursor)}`, {
        errorMessage: '답글을 불러오지 못했습니다.',
    });

// parentId를 주면 그 댓글의 답글로 달린다. 답글은 한 단계뿐이다.
export const createComment = (postId, content, parentId = null) =>
    request(`/api/community/posts/${postId}/comments`, {
        method: 'POST',
        body: { content, parentId },
        errorMessage: '댓글을 올리지 못했습니다.',
    });

// 댓글을 지우면 그 답글도 함께 지워진다.
export const deleteComment = (commentId) =>
    request(`/api/community/comments/${commentId}`, { method: 'DELETE', errorMessage: '댓글을 삭제하지 못했습니다.' });

// on이 true면 좋아요, false면 취소: { liked, likeCount }
export const setCommentLike = (commentId, on) =>
    request(`/api/community/comments/${commentId}/like`, {
        method: on ? 'PUT' : 'DELETE',
        errorMessage: '좋아요를 반영하지 못했습니다.',
    });

// ---- 신고 ----
// 신고 사유 목록: [{ code, label }]
export const fetchReportReasons = async () => {
    const data = await request('/api/community/reports/reasons', { errorMessage: '신고 사유를 불러오지 못했습니다.' });
    return data && Array.isArray(data.reasons) ? data.reasons : [];
};

// targetType: 'POST' | 'COMMENT' | 'USER', targetId: 글·댓글·사용자 번호, reason: 사유 code, detail: 상세(선택)
export const createReport = ({ targetType, targetId, reason, detail }) =>
    request('/api/community/reports', {
        method: 'POST',
        body: { targetType, targetId, reason, ...(detail && { detail }) },
        errorMessage: '신고하지 못했습니다.',
    });

// ---- 커뮤니티 이용 정지 ----
export const SUSPENDED_CODE = 'COMMUNITY_SUSPENDED';

// 내 정지 상태: { suspended, permanent, until(ISO-8601, 영구면 null), reason }
export const fetchMySuspension = () =>
    request('/api/community/me/suspension', { errorMessage: '정지 상태를 불러오지 못했습니다.' });
