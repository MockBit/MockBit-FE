import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { apiUrl } from '../config';
import './Avatar.css';

// 기본 프로필의 색상(0~359). 같은 사용자는 늘 같은 색이 나오도록 id나 닉네임에서 정한다.
const hueOf = (user) => {
    const seed = String((user && (user.userId ?? user.id ?? user.nickname)) || '');
    let hash = 0;
    for (let index = 0; index < seed.length; index += 1) {
        hash = (hash * 31 + seed.charCodeAt(index)) % 360;
    }
    return (hash * 47) % 360;
};

// 프로필 사진. user는 { nickname, profileImageUrl, userId | id }.
// 사진이 없거나 불러오지 못하면 닉네임 첫 글자를 넣은 기본 프로필을 그린다.
// 닉네임 옆에 놓는 장식이면 label을 생략하고, 사진만 단독으로 보일 때는 label로 대체 글을 준다.
const Avatar = ({ user, size = 40, label, className = '' }) => {
    const src = user && user.profileImageUrl ? apiUrl(user.profileImageUrl) : null;
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFailed(false);
    }, [src]);

    const boxStyle = { width: size, height: size };

    if (src && !failed) {
        return (
            <img
                className={`avatar ${className}`}
                style={boxStyle}
                src={src}
                alt={label || ''}
                loading="lazy"
                onError={() => setFailed(true)}
            />
        );
    }

    const initial = Array.from((user && user.nickname) || '')[0];
    return (
        <span
            className={`avatar avatar-default ${className}`}
            style={{ ...boxStyle, fontSize: Math.round(size * 0.42), '--avatar-hue': hueOf(user) }}
            role={label ? 'img' : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}
        >
            {initial ? initial.toUpperCase() : <User size={Math.round(size * 0.55)} />}
        </span>
    );
};

export default Avatar;
