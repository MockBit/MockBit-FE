import { request } from './client';

// 회원·내 정보 API.

// 내 계정: { id, userid, nickname, profileImageUrl, role }. 로그인 쿠키가 필요하다.
// role은 'USER' | 'ADMIN'.
export const fetchMe = () => request('/api/users/me', { errorMessage: '내 정보를 불러오지 못했습니다.' });

export const ADMIN_ROLE = 'ADMIN';

// 로그인이 아직 유효한지 서버에 묻는다. 유효하면 true, 아니면 false, 알 수 없으면(연결 실패 등) null을 돌려주고 던지지 않는다.
// 서버는 로그인 쿠키가 없으면 401 TOKEN_NOT_FOUND, 세션을 끊었으면 401 LOGIN_SESSION_EXPIRED로 답한다
// (뒤의 것은 api/client.js가 만료 처리도 부른다). 이 요청 때 서버가 오래된 로그인 토큰을 새것으로 바꿔 주기도 한다.
export const checkSession = async () => {
    try {
        const status = await request('/api/users/status');
        return !(status && status.isLoggedIn === false);
    } catch (error) {
        return error.status === 401 ? false : null;
    }
};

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

// 서버가 제공하는 기본 프로필 사진과, 그 배경으로 고를 수 있는 색상:
// { images: [{ key, name, imageUrl }], colors: [{ key, name, hex }] }
// 서버가 배경 색상을 주지 않으면 colors는 빈 배열이다 (화면은 색상 고르기를 그리지 않는다).
export const fetchDefaultProfileOptions = async () => {
    const data = await request('/api/users/default-profile-images', {
        errorMessage: '기본 프로필 목록을 불러오지 못했습니다.',
    });
    return {
        images: data && Array.isArray(data.images) ? data.images : [],
        colors: data && Array.isArray(data.colors) ? data.colors : [],
    };
};

// 배경 색상을 입힌 기본 프로필 사진의 주소. color(색상 key)가 없으면 그 사진의 기본 배경이다.
export const defaultProfileImageUrl = (imageUrl, color) =>
    color ? `${imageUrl}?color=${encodeURIComponent(color)}` : imageUrl;

// 프로필 사진 주소가 기본 프로필이면 { key, color }로 풀어 준다 (배경 색상을 고르지 않았으면 color는 null).
// 직접 올린 사진이거나 사진이 없으면 null.
export const parseDefaultProfileImage = (profileImageUrl, images) => {
    if (!profileImageUrl) return null;
    const [path, query = ''] = profileImageUrl.split('?');
    const image = images.find((item) => item.imageUrl === path);
    if (!image) return null;
    return { key: image.key, color: new URLSearchParams(query).get('color') };
};

// 아래 넷은 바뀐 내 계정(fetchMe와 같은 모양)을 돌려준다.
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

// 기본 프로필 사진 중 하나로 바꾼다. key와 color는 fetchDefaultProfileOptions가 준 값이고,
// color(배경 색상)를 고르지 않았으면 보내지 않는다.
export const setDefaultProfileImage = (key, color = null) =>
    request('/api/users/me/profile-image/default', {
        method: 'PUT',
        body: { key, ...(color && { color }) },
        errorMessage: '기본 프로필로 바꾸지 못했습니다.',
    });

// 프로필 사진을 지운다. 지우면 닉네임 첫 글자가 사진 자리에 보인다.
export const deleteProfileImage = () =>
    request('/api/users/me/profile-image', { method: 'DELETE', errorMessage: '프로필 사진을 지우지 못했습니다.' });
