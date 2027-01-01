import React, { useState, useContext } from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from './AuthContext';
import { apiUrl } from '../config';
import './Login.css';

const Login = () => {
  const [userid, setUserid] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const { setIsLoggedIn } = useContext(AuthContext);
  // 로그인이 필요한 동작을 하려다 온 경우, 로그인 뒤 보던 화면으로 돌아간다.
  // 앱 안의 주소('/...')만 받는다.
  const requested = location.state && location.state.from;
  const from = typeof requested === 'string' && requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    try {
      const response = await fetch(apiUrl('/api/users/login'), { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userid, password }),
        credentials: 'include'  
      });

      if (!response.ok) {
        throw new Error("아이디 또는 비밀번호가 일치하지 않습니다.");
      }
      
      setIsLoggedIn(true);
      navigate(from, { replace: true });
      window.location.reload();
    } catch (err) {
      // 서버에 닿지 못한 경우(네트워크 오류)는 따로 안내한다.
      setError(err instanceof TypeError ? "서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요." : err.message);
    }
  };

  return (
    <div className="login-container">
      <motion.div
        className="login-box"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        >
        <h2 className="login-title">로그인</h2>
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="userid">아이디</label>
            <input 
              type="text" 
              id="userid" 
              value={userid} 
              onChange={(e) => setUserid(e.target.value)}
              required 
            />
          </div>
          <div className="input-group">
            <label htmlFor="password">비밀번호</label>
            <input 
              type="password" 
              id="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)}
              required 
            />
          </div>
          {error && <p className="login-error" role="alert">{error}</p>}
          <motion.button className="login-button" type="submit">로그인</motion.button>
        </form>
        <motion.button className="signup-button" onClick={() => navigate('/signup')}>회원가입</motion.button>
      </motion.div>
    </div>
  );
};

export default Login;
