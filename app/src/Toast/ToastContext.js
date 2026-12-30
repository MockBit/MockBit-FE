import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import './Toast.css';

const MAX_TOASTS = 4;
const DURATION_MS = { info: 4000, success: 4000, warning: 6000, error: 6000 };

const ToastContext = createContext(() => {});

// 화면 오른쪽 위에 잠깐 떴다 사라지는 알림. showToast(message, type)로 띄운다.
// type: 'info' | 'success' | 'warning' | 'error'
export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    const nextId = useRef(1);
    const timers = useRef(new Map());

    const dismiss = useCallback((id) => {
        clearTimeout(timers.current.get(id));
        timers.current.delete(id);
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, []);

    const showToast = useCallback(
        (message, type = 'info') => {
            const id = nextId.current;
            nextId.current += 1;
            setToasts((prev) => [...prev, { id, message: String(message), type }].slice(-MAX_TOASTS));
            timers.current.set(id, setTimeout(() => dismiss(id), DURATION_MS[type] || DURATION_MS.info));
        },
        [dismiss]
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
