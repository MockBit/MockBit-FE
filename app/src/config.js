// 백엔드 주소. REACT_APP_API_BASE_URL이 있으면 그 값을 쓴다.
// 없으면 개발·테스트에서는 로컬 백엔드를, 운영 빌드에서는 화면을 내려받은 곳과 같은 출처를 쓴다.
// 운영에서는 화면을 내주는 서버가 /api와 /ws를 백엔드로 넘기므로, 주소를 빌드에 넣지 않아도 된다.
const defaultBaseUrl = process.env.NODE_ENV === 'production' ? window.location.origin : 'http://localhost:8080';

export const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || defaultBaseUrl;
// http는 ws로, https는 wss로 바뀐다.
export const WS_BASE_URL = API_BASE_URL.replace(/^http/, 'ws');

export const apiUrl = (path) => `${API_BASE_URL}${path}`;
