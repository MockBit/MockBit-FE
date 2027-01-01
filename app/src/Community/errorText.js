import { SESSION_EXPIRED_CODE } from '../api/client';

// 요청이 실패했을 때 보여 줄 문구. 서버가 준 message가 있으면 그대로, 서버에 닿지 못했으면 연결 안내를 쓴다.
export const errorText = (error) => {
    if (!error || !error.status) return '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.';
    // 세션 만료는 api/client.js가 정한 문구를 그대로 쓴다 (같은 문구의 알림은 한 번만 뜬다).
    if (error.code === SESSION_EXPIRED_CODE) return error.message;
    // 그 밖에 로그인이 풀린 경우 (화면은 로그인 상태로 알고 있었지만 서버가 401을 준 경우)
    if (error.status === 401) return '로그인이 필요합니다. 다시 로그인해주세요.';
    // 커뮤니티 정지(403 COMMUNITY_SUSPENDED)를 포함해, 나머지는 서버가 준 문구를 보여 준다.
    return error.message;
};
