import React, { useEffect } from 'react';
import './Modal.css';

// 화면 가운데 뜨는 창. 바깥을 누르거나 Esc를 누르면 닫힌다.
const Modal = ({ title, onClose, children }) => {
    useEffect(() => {
        const handleKey = (event) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [onClose]);

    return (
        <div
            className="modal-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div className="modal-content" role="dialog" aria-modal="true" aria-label={title}>
                <h3>{title}</h3>
                {children}
            </div>
        </div>
    );
};

export default Modal;
