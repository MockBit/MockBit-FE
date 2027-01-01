import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import './Toast.css';

const MAX_TOASTS = 4;
const DURATION_MS = { info: 4000, success: 4000, warning: 6000, error: 6000 };

const ToastContext = createContext(() => {});

// 화면 오른쪽 위에 잠깐 떴다 사라지는 알림. showToast(message, type)로 띄운다.
// type: 'info' | 'success' | 'warning' | 'error'
export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    // 지금 떠 있는 알림. 화면이 다시 그려지기 전에 이어서 온 알림도 비교할 수 있도록 state와 함께 바로 고친다.
    const visible = useRef([]);
    const nextId = useRef(1);
    const timers = useRef(new Map());

    const commit = useCallback((next) => {
        visible.current = next;
        setToasts(next);
    }, []);

    const dismiss = useCallback(
        (id) => {
            clearTimeout(timers.current.get(id));
            timers.current.delete(id);
            commit(visible.current.filter((toast) => toast.id !== id));
        },
        [commit]
    );

    const showToast = useCallback(
        (message, type = 'info') => {
            const text = String(message);
            // 같은 문구의 실패 안내가 이미 떠 있으면 하나 더 띄우지 않는다
            // (여러 요청이 같은 이유로 한꺼번에 실패했을 때, 예: 로그인 만료).
            const isFailure = type === 'error' || type === 'warning';
            if (isFailure && visible.current.some((toast) => toast.message === text)) return;

            const id = nextId.current;
            nextId.current += 1;
            commit([...visible.current, { id, message: text, type }].slice(-MAX_TOASTS));
            timers.current.set(id, setTimeout(() => dismiss(id), DURATION_MS[type] || DURATION_MS.info));
        },
        [commit, dismiss]
    );

    useEffect(() => {
        const pending = timers.current;
        return () => pending.forEach((timer) => clearTimeout(timer));
    }, []);

    return (
        <ToastContext.Provider value={showToast}>
            {children}
            <div className="toast-container">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`toast toast-${toast.type}`}
                        role={toast.type === 'error' ? 'alert' : 'status'}
                    >
                        <span className="toast-message">{toast.message}</span>
                        <button className="toast-close" aria-label="알림 닫기" onClick={() => dismiss(toast.id)}>
                            ×
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};

export const useToast = () => useContext(ToastContext);
