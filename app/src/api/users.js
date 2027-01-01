import { request } from './client';

// 회원·내 정보 API.

// 내 계정: { id, userid, nickname, profileImageUrl }. 로그인 쿠키가 필요하다.
export const fetchMe = () => request('/api/users/me', { errorMessage: '내 정보를 불러오지 못했습니다.' });

export const changePassword = (currentPassword, newPassword) =>
    request('/api/users/me/password', {
        method: 'PUT',
        body: { currentPassword, newPassword },
        errorMessage: '비밀번호 변경에 실패했습니다.',
    });

// 회원 탈퇴. 성공하면 BE가 로그인 쿠키를 만료시킨다.
export const deleteAccount = (password) =>
    request('/api/users/me', {
        method: 'DELETE',
        body: { password },
        errorMessage: '회원 탈퇴에 실패했습니다.',
    });

// 지금 쓰이지 않는 닉네임을 하나 만들어 준다 (예: "순조로운곰123").
export const fetchRandomNickname = async () => {
    const data = await request('/api/users/random-nickname', { errorMessage: '닉네임을 만들지 못했습니다.' });
    return data.nickname;
};

// 닉네임을 쓸 수 있는지(중복이 아닌지) 확인한다.
export const checkNickname = async (nickname) => {
    const data = await request(`/api/users/check-nickname?nickname=${encodeURIComponent(nickname)}`, {
        errorMessage: '닉네임 중복 확인에 실패했습니다.',
    });
    return Boolean(data.available);
};

// 아래 셋은 바뀐 내 계정({ id, userid, nickname, profileImageUrl })을 돌려준다.
export const changeNickname = (nickname) =>
    request('/api/users/me/nickname', {
        method: 'PUT',
        body: { nickname },
        errorMessage: '닉네임 변경에 실패했습니다.',
    });

// 프로필 사진 등록·변경. file은 JPEG·PNG·GIF, 5MB 이하여야 한다.
export const uploadProfileImage = (file) => {
    const form = new FormData();
    form.append('file', file);
    return request('/api/users/me/profile-image', {
        method: 'PUT',
        body: form,
        errorMessage: '프로필 사진을 올리지 못했습니다.',
    });
};

// 프로필 사진을 지우고 기본 프로필로 돌아간다.
export const deleteProfileImage = () =>
    request('/api/users/me/profile-image', { method: 'DELETE', errorMessage: '프로필 사진을 지우지 못했습니다.' });
