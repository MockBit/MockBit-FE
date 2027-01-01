import React, { useState } from 'react';
import useRequireLogin from '../Login/useRequireLogin';
import { useToast } from '../Toast/ToastContext';
import { setFollow } from '../api/community';
import { errorText } from './errorText';

// 팔로우 / 팔로잉(누르면 팔로우 취소) 버튼. 로그아웃 상태에서 누르면 로그인으로 안내한다.
// 바뀌면 onChange({ following, followerCount })로 알린다.
const FollowButton = ({ userId, nickname, following, onChange, small = false }) => {
    const requireLogin = useRequireLogin();
    const showToast = useToast();
    const [busy, setBusy] = useState(false);

    const handleClick = async () => {
        if (!requireLogin() || busy) return;
        setBusy(true);
        try {
            onChange(await setFollow(userId, !following));
        } catch (error) {
            console.error('팔로우 오류:', error);
            showToast(errorText(error), 'error');
        } finally {
            setBusy(false);
        }
    };

    return (
        <button
            type="button"
            className={`community-button follow-button ${following ? 'is-following' : 'accent'} ${small ? 'small' : ''}`}
            aria-pressed={following}
            aria-label={`${nickname} ${following ? '팔로우 취소' : '팔로우'}`}
            disabled={busy}
            onClick={handleClick}
        >
            {following ? (
                <>
                    <span className="follow-label">팔로잉</span>
                    <span className="follow-label-hover">팔로우 취소</span>
                </>
            ) : (
                '팔로우'
            )}
        </button>
    );
};

export default FollowButton;
