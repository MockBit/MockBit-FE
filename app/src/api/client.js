import { apiUrl } from '../config';

// 본문이 비어 있거나 JSON이 아니면 null을 돌려준다 (204, 본문 없는 200 응답 대응).
const readJson = async (response) => {
    const text = await response.text();
    if (!text) return null;
    try {
        return JSON.parse(text);
    } catch (error) {
        return null;
    }
};

// 로그인 쿠키를 포함한 요청. body가 FormData면(파일 올리기) 그대로, 그 밖에는 JSON으로 보낸다.
// 실패하면 BE가 준 message를 담은 Error를 던진다.
export const request = async (path, { method = 'GET', body, errorMessage = '요청 실패' } = {}) => {
    const isForm = body instanceof FormData;
    const response = await fetch(apiUrl(path), {
        method,
        // FormData는 브라우저가 경계 문자열을 넣은 Content-Type을 직접 붙인다.
        ...(!isForm && { headers: { 'Content-Type': 'application/json' } }),
        credentials: 'include',
        ...(body !== undefined && { body: isForm ? body : JSON.stringify(body) }),
    });

    const data = await readJson(response);
    if (!response.ok) {
        const error = new Error((data && data.message) || errorMessage);
        error.status = response.status;
        // BE 오류 코드(예: NO_POSITION). 코드에 따라 다르게 처리할 때 쓴다.
        error.code = (data && data.errorCode) || null;
        throw error;
    }
    return data;
};
