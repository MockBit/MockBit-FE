import { request } from './client';

// 관리자 API (/api/admin/**). 로그인하지 않았으면 401, 관리자가 아니면 403 ADMIN_ONLY.
// 신고: { id, status: 'PENDING' | 'RESOLVED' | 'DISMISSED', targetType: 'POST' | 'COMMENT' | 'USER', targetId,
//         postId(그 글로 이동할 번호, 사용자 신고면 null), reason, reasonLabel, detail,
//         contentSnapshot(신고 당시 글·댓글 내용, 사용자 신고면 null), targetExists, createdAt,
//         reporter | null, targetUser | null, targetUserReportCount, targetUserSuspension(현재 정지) | null,
//         decision | null, handledAt, handledBy | null, note }
// 정지: { id, user | null, type: 'TEMPORARY' | 'PERMANENT', reason, startsAt, endsAt(영구면 null), active,
//         reportId, createdBy | null, liftedAt }
// 건의: { id, category, categoryLabel, content, status: 'NEW'(읽지 않음) | 'READ'(읽음), createdAt,
//         author | null, readAt, readBy | null }
// 사용자(reporter, targetUser, handledBy, user, createdBy, author, readBy)는 { userId, nickname, profileImageUrl }이고,
// 탈퇴했으면 null이다.

const PAGE_SIZE = 20;

const listQuery = (status, cursor, size = PAGE_SIZE) => {
    const params = new URLSearchParams({ status, size: String(size) });
    if (cursor) params.set('cursor', cursor);
    return params;
};

// status: 'PENDING' | 'RESOLVED' | 'DISMISSED' | 'ALL'. 응답: { reports, nextCursor, pendingCount }
export const fetchAdminReports = ({ status, cursor }) =>
    request(`/api/admin/reports?${listQuery(status, cursor)}`, { errorMessage: '신고 목록을 불러오지 못했습니다.' });

// 신고 한 건과 대상 사용자의 정지 이력(suspensionHistory, 최신순)
export const fetchAdminReport = (reportId) =>
    request(`/api/admin/reports/${reportId}`, { errorMessage: '신고를 불러오지 못했습니다.' });

// decision: 'DISMISS' | 'DELETE_CONTENT' | 'SUSPEND_TEMPORARY' | 'SUSPEND_PERMANENT'
// days는 일시 정지일 때만(1~365), deleteContent는 정지하면서 신고된 글·댓글도 지울지,
// reason은 사용자에게 보일 사유, note는 관리자 메모. 처리된 신고를 돌려준다.
export const resolveReport = (reportId, body) =>
    request(`/api/admin/reports/${reportId}/resolve`, {
        method: 'POST',
        body,
        errorMessage: '신고를 처리하지 못했습니다.',
    });

// status: 'ACTIVE' | 'ALL'. 응답: { suspensions, nextCursor }
export const fetchSuspensions = ({ status, cursor }) =>
    request(`/api/admin/suspensions?${listQuery(status, cursor)}`, { errorMessage: '정지 목록을 불러오지 못했습니다.' });

// 정지를 해제하고 바뀐 정지를 돌려준다.
export const liftSuspension = (suspensionId) =>
    request(`/api/admin/suspensions/${suspensionId}/lift`, { method: 'POST', errorMessage: '정지를 해제하지 못했습니다.' });

// 이용 통계. days는 7~90 (범위 밖이면 400 INVALID_STATS_CONDITION).
// 응답: { generatedAt, days,
//         summary: { totalUsers, newUsersToday, visitorsToday, visitors7d, visitors30d, totalPosts, postsToday,
//                    totalComments, commentsToday, totalTrades, tradesToday, pendingReports, activeSuspensions },
//         daily: [{ date: 'YYYY-MM-DD', newUsers, visitors, posts, comments, trades }] }
// daily는 오래된 날부터 days개이고, 날짜와 "오늘"은 한국 시간 기준이다.
// visitors는 로그인한 상태로 서비스를 쓴 사용자 수(중복 제거, 근사값), trades는 체결 건수.
export const fetchAdminStats = (days) =>
    request(`/api/admin/stats?days=${days}`, { errorMessage: '이용 통계를 불러오지 못했습니다.' });

// status: 'NEW' | 'READ' | 'ALL'. 응답: { suggestions, nextCursor, newCount }
// newCount는 status와 무관하게 아직 읽지 않은 건의 전체 수다. 목록에도 내용 전문이 온다.
export const fetchAdminSuggestions = ({ status, cursor, size }) =>
    request(`/api/admin/suggestions?${listQuery(status, cursor, size)}`, {
        errorMessage: '건의 목록을 불러오지 못했습니다.',
    });

// 건의를 읽음으로 바꾸고 바뀐 건의를 돌려준다. 이미 읽은 건의에 다시 보내도 처음 읽은 기록은 그대로다.
export const markSuggestionRead = (suggestionId) =>
    request(`/api/admin/suggestions/${suggestionId}/read`, {
        method: 'POST',
        errorMessage: '건의를 읽음으로 바꾸지 못했습니다.',
    });
