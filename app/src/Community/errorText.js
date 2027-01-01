// 요청이 실패했을 때 보여 줄 문구. 서버가 준 message가 있으면 그대로, 서버에 닿지 못했으면 연결 안내를 쓴다.
export const errorText = (error) => {
    if (!error || !error.status) return '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.';
    // 로그인이 풀린 경우 (화면은 로그인 상태로 알고 있었지만 서버가 401을 준 경우)
    if (error.status === 401) return '로그인이 필요합니다. 다시 로그인해주세요.';
    return error.message;
};
