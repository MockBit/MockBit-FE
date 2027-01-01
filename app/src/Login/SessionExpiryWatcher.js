import { useCallback, useContext, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from './AuthContext';
import { useToast } from '../Toast/ToastContext';
import { SESSION_EXPIRED_MESSAGE, setSessionExpiredHandler } from '../api/client';
import { checkSession } from '../api/users';

// 로그인한 채 탭을 켜 두는 동안 로그인 상태를 다시 확인하는 간격.
// 서버는 이 요청(GET) 때 오래된 로그인 토큰을 새것으로 바꿔 주므로, 가만히 보고만 있어도 로그인이 유지된다.
const KEEP_ALIVE_INTERVAL_MS = 10 * 60 * 1000;
// 탭을 자주 오갈 때 확인 요청이 몰리지 않도록, 탭이 다시 보일 때는 마지막 확인에서 이만큼 지난 뒤에만 확인한다.
const KEEP_ALIVE_MIN_GAP_MS = 60 * 1000;

// 화면은 로그인 상태로 알고 있는데 서버가 세션 만료(401 LOGIN_SESSION_EXPIRED)를 알려 오면
// 로그인 상태를 지우고, 안내한 뒤 로그인 화면으로 보낸다. 로그인을 마치면 보던 화면으로 돌아온다.
// 로그인해 있는 동안에는 로그인 상태를 가끔 다시 확인해 로그인을 유지하고, 다른 기기에서 끊긴 로그인도 알아챈다.
// 화면에 그리는 것은 없다.
const SessionExpiryWatcher = () => {
    const { isLoggedIn, setIsLoggedIn, setUserId } = useContext(AuthContext);
    const navigate = useNavigate();
    const location = useLocation();
    const showToast = useToast();
    // 요청이 실패한 시점의 값을 읽기 위해 매번 새로 담아 둔다.
    const latest = useRef({});
    latest.current = { isLoggedIn, from: location.pathname + location.search };

    // 세션이 끊긴 것을 알았을 때 할 일.
    const expire = useCallback(() => {
        const { isLoggedIn: loggedIn, from } = latest.current;
        // 로그아웃 상태에서는 알릴 것이 없다. 여러 요청이 한꺼번에 실패해도 한 번만 처리한다.
        if (!loggedIn) return;
        latest.current.isLoggedIn = false;
        setIsLoggedIn(false);
        setUserId(null);
        showToast(SESSION_EXPIRED_MESSAGE, 'warning');
        navigate('/login', { state: { from } });
    }, [navigate, setIsLoggedIn, setUserId, showToast]);

    useEffect(() => {
        setSessionExpiredHandler(expire);
        return () => setSessionExpiredHandler(null);
    }, [expire]);

    // 아래의 확인 주기가 화면을 옮길 때마다 처음부터 다시 시작되지 않도록, expire는 ref로 읽는다
    // (expire는 화면을 옮기면 새로 만들어진다).
    const expireRef = useRef(expire);
    expireRef.current = expire;

    // 로그인해 있는 동안: 10분마다, 그리고 탭이 다시 보일 때 로그인 상태를 확인한다.
    useEffect(() => {
        if (!isLoggedIn) return undefined;
        let stopped = false;
        // 로그인했거나 화면을 처음 열 때 이미 한 번 확인했다.
        let lastCheckedAt = Date.now();
        const check = async () => {
            lastCheckedAt = Date.now();
            // 로그인이 끊겼으면(세션 만료, 또는 로그인 쿠키가 없어짐) 만료 처리를 한다.
            // 알 수 없으면(연결 끊김 등) 그대로 두고 다음 확인 때 다시 본다.
            const loggedIn = await checkSession();
            if (!stopped && loggedIn === false) expireRef.current();
        };
        const timer = setInterval(check, KEEP_ALIVE_INTERVAL_MS);
        const checkWhenVisible = () => {
            if (document.visibilityState === 'visible' && Date.now() - lastCheckedAt >= KEEP_ALIVE_MIN_GAP_MS) check();
        };
        document.addEventListener('visibilitychange', checkWhenVisible);
        return () => {
            stopped = true;
            clearInterval(timer);
            document.removeEventListener('visibilitychange', checkWhenVisible);
        };
    }, [isLoggedIn]);

    return null;
};

export default SessionExpiryWatcher;
