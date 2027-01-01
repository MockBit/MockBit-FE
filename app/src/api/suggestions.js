import { request } from './client';

// 건의 API. 종류 목록은 누구나, 보내기와 내가 보낸 목록은 로그인이 필요하다.
// 커뮤니티 이용 정지와는 무관하다 (정지된 사용자도 건의를 보낼 수 있다).
// 내 건의: { id, category, categoryLabel, content, status: 'NEW'(관리자 확인 전) | 'READ'(확인됨), createdAt,
//           readAt(확인 전이면 null) }

const PAGE_SIZE = 20;

// 건의 종류와 제한: { categories: [{ code, label }], maxContentLength, dailyLimit }
// 종류는 서버에서 늘어날 수 있으니 받은 그대로 그린다.
export const fetchSuggestionCategories = () =>
    request('/api/suggestions/categories', { errorMessage: '건의 종류를 불러오지 못했습니다.' });

// 건의를 보낸다. content는 앞뒤 공백을 뺀 1~maxContentLength자. 응답: { id }
// 실패(종류 오류, 빈 내용, 길이 초과, 하루 제한 초과)는 서버 message를 그대로 보여 주면 된다.
export const createSuggestion = ({ category, content }) =>
    request('/api/suggestions', {
        method: 'POST',
        body: { category, content },
        errorMessage: '건의를 보내지 못했습니다.',
    });

// 내가 보낸 건의 (최신순). 응답: { suggestions, nextCursor }
export const fetchMySuggestions = (cursor) => {
    const params = new URLSearchParams({ size: String(PAGE_SIZE) });
    if (cursor) params.set('cursor', cursor);
    return request(`/api/suggestions/me?${params}`, { errorMessage: '보낸 건의를 불러오지 못했습니다.' });
};
