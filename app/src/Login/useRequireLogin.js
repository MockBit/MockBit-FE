import { useCallback, useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from './AuthContext';
import { useToast } from '../Toast/ToastContext';

// 로그인해야 할 수 있는 동작(글쓰기, 좋아요, 리포스트, 팔로우 등) 앞에서 부른다.
// 로그인 상태면 true. 아니면 안내를 띄우고 로그인 화면으로 보낸 뒤 false를 돌려준다.
// 로그인을 마치면 보던 화면으로 돌아온다 (Login.js가 state.from을 읽는다).
const useRequireLogin = () => {
    const { isLoggedIn } = useContext(AuthContext);
    const navigate = useNavigate();
    const location = useLocation();
    const showToast = useToast();
    const from = location.pathname + location.search;

    return useCallback(() => {
        if (isLoggedIn) return true;
        showToast('로그인 후 이용할 수 있습니다.', 'info');
        navigate('/login', { state: { from } });
        return false;
    }, [isLoggedIn, navigate, showToast, from]);
};

export default useRequireLogin;
