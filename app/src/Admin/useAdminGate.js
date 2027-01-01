import { useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import { useToast } from '../Toast/ToastContext';
import { SESSION_EXPIRED_CODE } from '../api/client';
import { ADMIN_ROLE, fetchMe } from '../api/users';

// 관리자 화면의 문지기. 내 계정을 새로 읽어 관리자인지 확인하고, 아니면 안내한 뒤 돌려보낸다
// (로그아웃 상태면 로그인 화면으로, 관리자가 아니면 홈으로).
// 돌려주는 값: { status: 'checking' | 'allowed' | 'error', message, retry }
const useAdminGate = () => {
    const { isLoggedIn, authChecked, setProfile } = useContext(AuthContext);
    const navigate = useNavigate();
    const location = useLocation();
    const showToast = useToast();
    const [state, setState] = useState({ status: 'checking', message: '' });
    const [retryCount, setRetryCount] = useState(0);
    // 화면 안에서 탭을 바꿔 주소가 달라져도 다시 확인하지 않도록 ref로 둔다.
    const from = useRef('');
    from.current = location.pathname + location.search;

    useEffect(() => {
        if (!authChecked) return undefined;

        const sendToLogin = () => {
            showToast('로그인 후 이용할 수 있습니다.', 'info');
            navigate('/login', { replace: true, state: { from: from.current } });
        };
        if (!isLoggedIn) {
            sendToLogin();
            return undefined;
        }

        let cancelled = false;
        setState({ status: 'checking', message: '' });
        fetchMe()
            .then((me) => {
                if (cancelled) return;
                setProfile(me);
                if (me.role === ADMIN_ROLE) {
                    setState({ status: 'allowed', message: '' });
                    return;
                }
                showToast('관리자만 볼 수 있는 화면입니다.', 'warning');
                navigate('/', { replace: true });
            })
            .catch((error) => {
                if (cancelled) return;
                console.error('관리자 확인 오류:', error);
                // 세션 만료는 SessionExpiryWatcher가 안내하고 로그인 화면으로 보낸다.
                if (error.code === SESSION_EXPIRED_CODE) return;
                if (error.status === 401) {
                    sendToLogin();
                    return;
                }
                setState({
                    status: 'error',
                    message: error.status ? error.message : '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.',
                });
            });
        return () => {
            cancelled = true;
        };
    }, [authChecked, isLoggedIn, retryCount, navigate, setProfile, showToast]);

    return { ...state, retry: () => setRetryCount((count) => count + 1) };
};

export default useAdminGate;
