// 백엔드 주소. 배포 환경에서는 REACT_APP_API_BASE_URL로 바꿀 수 있다.
export const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8080';
export const WS_BASE_URL = API_BASE_URL.replace(/^http/, 'ws');

export const apiUrl = (path) => `${API_BASE_URL}${path}`;
