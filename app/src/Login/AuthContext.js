import React, { createContext, useState, useEffect } from 'react';
import { apiUrl } from '../config';
import { fetchMe } from '../api/users';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [userId, setUserId] = useState(null);
    // 로그인 상태 확인이 끝났는지. 끝나기 전에는 isLoggedIn이 false여도 비로그인으로 단정할 수 없다.
    const [authChecked, setAuthChecked] = useState(false);
    // 로그인한 사용자의 계정({ id, userid, nickname, profileImageUrl, role }). 내비게이션과 커뮤니티가 쓴다.
    // 닉네임이나 프로필 사진을 바꾸면 setProfile로 갱신한다.
    const [profile, setProfile] = useState(null);

    useEffect(() => {
        const checkLoginStatus = async () => {
            try {
                const response = await fetch(apiUrl('/api/users/status'), {
                    method: 'GET',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                });
                const data = await response.json();
                // 로그아웃 상태면 서버가 isLoggedIn 없이 오류 본문(401)을 줄 수 있다. 그때도 false로 둔다.
                setIsLoggedIn(data.isLoggedIn === true);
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

    useEffect(() => {
        if (!isLoggedIn) {
            setProfile(null);
            return undefined;
        }
        let cancelled = false;
        fetchMe()
            .then((data) => {
                if (!cancelled) setProfile(data);
            })
            .catch((error) => console.error('내 정보 조회 오류:', error));
        return () => {
            cancelled = true;
        };
    }, [isLoggedIn]);

    return (
        <AuthContext.Provider
            value={{ isLoggedIn, setIsLoggedIn, userId, setUserId, authChecked, profile, setProfile }}
        >
            {children}
        </AuthContext.Provider>
    );
};