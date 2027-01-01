import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

// 글·댓글·프로필의 더보기(⋯) 메뉴. items는 [{ label, onSelect, danger }]이고, 비어 있으면 그리지 않는다.
// 바깥을 누르거나 Esc를 누르면 닫힌다.
const MoreMenu = ({ items, label = '더보기' }) => {
    const [open, setOpen] = useState(false);
    const root = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const handleDown = (event) => {
            if (root.current && !root.current.contains(event.target)) setOpen(false);
        };
        const handleKey = (event) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', handleDown);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleDown);
            document.removeEventListener('keydown', handleKey);
        };
    }, [open]);

    if (items.length === 0) return null;

    return (
        <div className="more-menu" ref={root}>
            <button
                type="button"
                className="more-menu-button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={label}
                title={label}
                onClick={() => setOpen((value) => !value)}
            >
                <MoreHorizontal size={18} />
            </button>
            {open && (
                <ul className="more-menu-list" role="menu">
                    {items.map((item) => (
                        <li key={item.label} role="none">
                            <button
                                type="button"
                                role="menuitem"
                                className={item.danger ? 'danger' : ''}
                                onClick={() => {
                                    setOpen(false);
                                    item.onSelect();
                                }}
                            >
                                {item.label}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default MoreMenu;
