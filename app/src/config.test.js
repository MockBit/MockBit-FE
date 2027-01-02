// config.js는 불러올 때 환경 변수를 읽으므로, 경우마다 환경을 바꾼 뒤 새로 불러온다.
const loadConfig = (env) => {
    const saved = { NODE_ENV: process.env.NODE_ENV, REACT_APP_API_BASE_URL: process.env.REACT_APP_API_BASE_URL };
    const apply = (values) =>
        Object.entries(values).forEach(([name, value]) => {
            if (value === undefined) delete process.env[name];
            else process.env[name] = value;
        });

    apply({ REACT_APP_API_BASE_URL: undefined, ...env });
    let config;
    jest.isolateModules(() => {
        config = require('./config');
    });
    apply(saved);
    return config;
};

test('개발·테스트에서는 로컬 백엔드를 쓴다', () => {
    ['development', 'test'].forEach((mode) => {
        const config = loadConfig({ NODE_ENV: mode });
        expect(config.API_BASE_URL).toBe('http://localhost:8080');
        expect(config.WS_BASE_URL).toBe('ws://localhost:8080');
        expect(config.apiUrl('/api/users/status')).toBe('http://localhost:8080/api/users/status');
    });
});

test('운영 빌드에서는 화면을 내려받은 곳과 같은 출처를 쓴다', () => {
    const config = loadConfig({ NODE_ENV: 'production' });
    expect(config.API_BASE_URL).toBe(window.location.origin);
    expect(config.WS_BASE_URL).toBe(window.location.origin.replace(/^http/, 'ws'));
    expect(config.apiUrl('/api/users/status')).toBe(`${window.location.origin}/api/users/status`);
});

test('REACT_APP_API_BASE_URL이 있으면 어느 환경에서든 그 값이 먼저다', () => {
    ['development', 'test', 'production'].forEach((mode) => {
        const config = loadConfig({ NODE_ENV: mode, REACT_APP_API_BASE_URL: 'https://api.mockbit.test' });
        expect(config.API_BASE_URL).toBe('https://api.mockbit.test');
        // https는 wss로 바뀐다
        expect(config.WS_BASE_URL).toBe('wss://api.mockbit.test');
    });
});
