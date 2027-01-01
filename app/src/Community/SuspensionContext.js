import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AuthContext } from '../Login/AuthContext';
import { useToast } from '../Toast/ToastContext';
import { SUSPENDED_CODE, fetchMySuspension } from '../api/community';
import { errorText } from './errorText';
import { formatFullTime } from './timeFormat';

// 커뮤니티 이용 정지 상태. 정지 중이면 suspension이 { permanent, until, reason }, 아니면 null이다.
// 커뮤니티 밖(내 정보의 팔로워 목록 등)에서는 기본값이 쓰인다.
const SuspensionContext = createContext({ suspension: null, refresh: () => {} });

export const useSuspension = () => useContext(SuspensionContext);

// 커뮤니티 화면들을 감싸는 틀. 로그인 상태로 커뮤니티 화면에 들어오거나 화면을 옮길 때마다 내 정지 상태를 읽는다.
export const CommunityLayout = () => {
    const { isLoggedIn, authChecked } = useContext(AuthContext);
    const { pathname } = useLocation();
    const [suspension, setSuspension] = useState(null);
    const [reloadCount, setReloadCount] = useState(0);

    useEffect(() => {
        if (!authChecked) return undefined;
        if (!isLoggedIn) {
            setSuspension(null);
            return undefined;
        }
        let cancelled = false;
        fetchMySuspension()
            .then((data) => {
                if (!cancelled) setSuspension(data && data.suspended ? data : null);
            })
            // 읽지 못하면 정지가 아닌 것으로 둔다. 정지 중이라면 쓰기 요청이 거절될 때 다시 읽는다.
            .catch((error) => console.error('정지 상태 조회 오류:', error));
        return () => {
            cancelled = true;
        };
    }, [authChecked, isLoggedIn, pathname, reloadCount]);

    const refresh = useCallback(() => setReloadCount((count) => count + 1), []);
    const value = useMemo(() => ({ suspension, refresh }), [suspension, refresh]);

    return (
        <SuspensionContext.Provider value={value}>
            <Outlet />
        </SuspensionContext.Provider>
    );
};

// 커뮤니티 요청이 실패했을 때 부를 함수를 돌려준다.
// 실패 문구를 알리고, 정지 때문에 거절됐으면 정지 상태를 다시 읽어 안내 띠를 띄운다.
export const useCommunityFailure = () => {
    const showToast = useToast();
    const { refresh } = useSuspension();

    return useCallback(
        (error) => {
            if (error && error.code === SUSPENDED_CODE) refresh();
            showToast(errorText(error), 'error');
        },
        [showToast, refresh]
    );
};

// 정지 기한을 글로 쓴다: "영구 정지" 또는 "2027년 1월 8일 오후 3:00까지"
export const suspensionPeriodText = ({ permanent, until }) => {
    if (permanent) return '영구 정지';
    const time = formatFullTime(until);
    return time ? `${time}까지` : '기한 미정';
};

// 정지 중일 때 커뮤니티 화면 위쪽에 보이는 안내 띠.
export const SuspensionBanner = () => {
    const { suspension } = useSuspension();
    if (!suspension) return null;

    return (
        <div className="suspension-banner" role="status">
            <ShieldAlert size={20} aria-hidden="true" />
            <div>
                <strong>커뮤니티 이용이 정지되었습니다.</strong>
                <dl>
                    <div>
                        <dt>기한</dt>
                        <dd>{suspensionPeriodText(suspension)}</dd>
                    </div>
                    {suspension.reason && (
                        <div>
                            <dt>사유</dt>
                            <dd>{suspension.reason}</dd>
                        </div>
                    )}
                </dl>
                <p>
                    정지 중에는 글·댓글 쓰기, 좋아요, 리포스트, 팔로우를 할 수 없습니다. 읽기, 내 글·댓글 삭제, 좋아요·팔로우
                    취소, 신고는 할 수 있습니다.
                </p>
            </div>
        </div>
    );
};
