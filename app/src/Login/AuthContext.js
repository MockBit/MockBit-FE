import React, { createContext, useState, useEffect } from 'react';
import { apiUrl } from '../config';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [userId, setUserId] = useState(null);
    // 로그인 상태 확인이 끝났는지. 끝나기 전에는 isLoggedIn이 false여도 비로그인으로 단정할 수 없다.
    const [authChecked, setAuthChecked] = useState(false);

    useEffect(() => {
        const checkLoginStatus = async () => {
            try {
                const response = await fetch(apiUrl('/api/users/status'), {
                    method: 'GET',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                });
                const data = await response.json();
                setIsLoggedIn(data.isLoggedIn);
                setUserId(data.userId || null);
            } catch (error) {
                console.error('로그인 상태 확인 오류:', error);
                setIsLoggedIn(false);
                setUserId(null);
            } finally {
                setAuthChecked(true);
            }
        };
        checkLoginStatus();
    }, []);

    return (
        <AuthContext.Provider value={{ isLoggedIn, setIsLoggedIn, userId, setUserId, authChecked }}>
            {children}
        </AuthContext.Provider>
    );
};