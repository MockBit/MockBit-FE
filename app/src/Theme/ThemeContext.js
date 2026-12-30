import React, { createContext, useEffect, useState } from 'react';

// public/index.html의 초기 테마 스크립트와 같은 키를 쓴다.
const STORAGE_KEY = 'mockbit-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

const readStoredTheme = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored === 'light' || stored === 'dark' ? stored : null;
    } catch (error) {
        return null;
    }
};

const storeTheme = (theme) => {
    try {
        localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
        // 저장소를 쓸 수 없으면 이번 방문에만 적용된다.
    }
};

const getSystemTheme = () =>
    window.matchMedia && window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';

export const ThemeContext = createContext({ theme: 'light', toggleTheme: () => {} });

export const ThemeProvider = ({ children }) => {
    const [theme, setTheme] = useState(() => readStoredTheme() || getSystemTheme());

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
    }, [theme]);

    // 사용자가 직접 고르기 전까지는 시스템 설정이 바뀌면 따라간다.
    useEffect(() => {
        if (!window.matchMedia) return undefined;
        const media = window.matchMedia(DARK_QUERY);
        const handleChange = (event) => {
            if (!readStoredTheme()) setTheme(event.matches ? 'dark' : 'light');
        };
        media.addEventListener('change', handleChange);
        return () => media.removeEventListener('change', handleChange);
    }, []);

    const toggleTheme = () => {
        const next = theme === 'dark' ? 'light' : 'dark';
        storeTheme(next);
        setTheme(next);
    };

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};
