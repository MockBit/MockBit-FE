import React from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../Profile/Avatar';

// 관리자 화면 여러 곳에서 쓰는 작은 부품.

// 권한 확인이 끝나야 children(관리자 화면)을 그린다. gate는 useAdminGate가 돌려준 값.
export const AdminGateView = ({ gate, children }) => {
    if (gate.status === 'allowed') return children;
    return (
        <div className="community-state" role={gate.status === 'error' ? 'alert' : undefined}>
            {gate.status === 'error' ? (
                <>
                    <p>{gate.message}</p>
                    <button type="button" className="community-button ghost" onClick={gate.retry}>
                        다시 시도
                    </button>
                </>
            ) : (
                <p>권한을 확인하는 중입니다...</p>
            )}
        </div>
    );
};

// 사용자 한 명: 사진과 닉네임(누르면 커뮤니티 프로필). 탈퇴했으면 user가 null로 온다.
export const AdminUser = ({ user, size = 28 }) => {
    if (!user) return <span className="admin-muted">탈퇴한 사용자</span>;
    return (
        <Link to={`/community/users/${user.userId}`} className="admin-user">
            <Avatar user={user} size={size} />
            <span>{user.nickname}</span>
        </Link>
    );
};

// 상태·종류를 나타내는 작은 이름표. tone: 'neutral' | 'accent' | 'danger' | 'success' | 'muted'
export const Chip = ({ tone = 'neutral', children }) => <span className={`admin-chip tone-${tone}`}>{children}</span>;

export const REPORT_STATUS_TONES = { PENDING: 'accent', RESOLVED: 'success', DISMISSED: 'muted' };
