import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { apiUrl } from '../config';
import { useToast } from '../Toast/ToastContext';
import { isValidPassword } from '../Account/passwordRule';
import { checkNickname, fetchRandomNickname } from '../api/users';
import './SignUp.css';

const Signup = () => {
  const [userid, setUserid] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [useridAvailable, setUseridAvailable] = useState(null);
  const [nicknameAvailable, setNicknameAvailable] = useState(null);
  const [useridChecked, setUseridChecked] = useState(false);
  const [nicknameChecked, setNicknameChecked] = useState(false);
  const [showUseridMessage, setShowUseridMessage] = useState(false);
  const [showPasswordMessage, setShowPasswordMessage] = useState(false);
  const [showNicknameMessage, setShowNicknameMessage] = useState(false);
  const [generating, setGenerating] = useState(false);
  // 사용자가 닉네임 칸을 직접 고쳤는지. 고친 뒤에는 자동 생성 결과로 덮어쓰지 않는다.
  const nicknameEdited = useRef(false);
  const navigate = useNavigate();
  const showToast = useToast();

  // 서버가 지금 쓰이지 않는 닉네임을 만들어 주므로 중복 확인을 마친 것으로 본다.
  // quiet면 실패해도 알리지 않는다 (처음 화면을 열 때. 칸을 비워 두면 직접 입력하면 된다).
  const generateNickname = useCallback(
    async ({ quiet }) => {
      setGenerating(true);
      try {
        const generated = await fetchRandomNickname();
        if (quiet && nicknameEdited.current) return;
        nicknameEdited.current = false;
        setNickname(generated);
        setNicknameAvailable(true);
        setNicknameChecked(true);
        setShowNicknameMessage(false);
      } catch (error) {
        console.error('닉네임 생성 오류:', error);
        if (!quiet) showToast(error.status ? error.message : '닉네임을 만들지 못했습니다. 직접 입력해주세요.', 'error');
      } finally {
        setGenerating(false);
      }
    },
    [showToast]
  );

  // 화면을 열면 닉네임을 자동으로 채운다.
  useEffect(() => {
    generateNickname({ quiet: true });
  }, [generateNickname]);

  const validateUserid = async () => {
    if (userid.length < 8 || userid.length > 14) {
      showToast('아이디는 8~14자여야 합니다.', 'warning');
      return;
    }
    try {
      const response = await fetch(apiUrl(`/api/users/check-id?userid=${userid}`));
      const data = await response.json();
      setUseridAvailable(data.available);
      setUseridChecked(true);
    } catch (error) {
      showToast('아이디 중복 확인 중 오류가 발생했습니다.', 'error');
    }
  };

  // 닉네임 앞뒤 공백은 빼고 다룬다.
  const trimmedNickname = nickname.trim();
  const nicknameLengthOk = trimmedNickname.length >= 2 && trimmedNickname.length <= 14;
  // 닉네임을 비워 두면 서버가 자동으로 정해 준다. 적었다면 중복 확인을 마쳐야 한다.
  const nicknameReady = trimmedNickname === '' || (nicknameChecked && nicknameAvailable);

  const validateNickname = async () => {
    if (!nicknameLengthOk) {
      showToast('닉네임은 2~14자여야 합니다.', 'warning');
      return;
    }
    try {
      setNicknameAvailable(await checkNickname(trimmedNickname));
      setNicknameChecked(true);
    } catch (error) {
      showToast('닉네임 중복 확인 중 오류가 발생했습니다.', 'error');
    }
  };

  const validatePassword = () => isValidPassword(password);
  const canSubmit = useridChecked && useridAvailable && nicknameReady && validatePassword();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSubmit) {
      showToast('입력 조건을 충족하지 않았습니다.', 'warning');
      return;
    }

    try {
      const response = await fetch(apiUrl('/api/users'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // 닉네임을 비웠으면 보내지 않는다 (서버가 만든다).
        body: JSON.stringify({ userid, password, ...(trimmedNickname && { nickname: trimmedNickname }) }),
      });

      if (response.ok) {
        showToast('회원가입이 완료되었습니다.', 'success');
        navigate('/');
      } else {
        // BE가 이유를 알려 주면 그 메시지를 보여 준다.
        const data = await response.json().catch(() => null);
        showToast((data && data.message) || '회원가입 실패. 다시 시도해주세요.', 'error');
      }
    } catch (error) {
      showToast('회원가입 요청 중 오류가 발생했습니다.', 'error');
    }
  };

  return (
    <div className="signup-container">
      <motion.div 
        className="signup-box"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h2 className="signup-title">회원가입</h2>
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="userid">아이디 (8~14자)</label>
            <div className="input-wrapper">
              <input 
                type="text" 
                id="userid" 
                value={userid} 
                onChange={(e) => { setUserid(e.target.value); setShowUseridMessage(true); setUseridAvailable(null); setUseridChecked(false); }}
                required 
              />
              <button 
                type="button" 
                onClick={validateUserid} 
                className="check-button"
                disabled={userid.length < 8 || userid.length > 14}
              >
                중복 확인
              </button>
            </div>
            {showUseridMessage && (
              <p className={userid.length >= 8 && userid.length <= 14 ? 'success-text' : 'error-text'}>
                {userid.length < 8 || userid.length > 14 ? '아이디는 8~14자여야 합니다.' : '올바른 형식입니다.'}
              </p>
            )}
            {useridChecked && (
              <p className={useridAvailable ? 'success-text' : 'error-text'}>
                {useridAvailable ? '사용 가능한 아이디입니다.' : '이미 사용 중인 아이디입니다.'}
              </p>
            )}
          </div>

          <div className="input-group">
            <label htmlFor="password">비밀번호 (8~14자, 영문·숫자·특수문자 필수)</label>
            <input 
              type="password" 
              id="password" 
              value={password} 
              onChange={(e) => { setPassword(e.target.value); setShowPasswordMessage(true); }}
              required 
            />
            {showPasswordMessage && (
              <p className={validatePassword() ? 'success-text' : 'error-text'}>
                {validatePassword() ? '올바른 비밀번호 형식입니다.' : '비밀번호는 8~14자이며 영문자, 숫자, 특수문자(!@#$%^&*()_+-=)를 각각 1개 이상 포함해야 합니다.'}
              </p>
            )}
          </div>

          <div className="input-group">
            <label htmlFor="nickname">닉네임 (2~14자)</label>
            <div className="input-wrapper">
              <input 
                type="text" 
                id="nickname" 
                value={nickname} 
                onChange={(e) => { nicknameEdited.current = true; setNickname(e.target.value); setShowNicknameMessage(true); setNicknameAvailable(null); setNicknameChecked(false); }}
                placeholder="비워 두면 자동으로 정해집니다"
              />
              <button
                type="button"
                onClick={() => generateNickname({ quiet: false })}
                className="icon-button"
                disabled={generating}
                aria-label="닉네임 다시 생성"
                title="닉네임 다시 생성"
              >
                <RefreshCw size={18} className={generating ? 'spinning' : ''} />
              </button>
              <button 
                type="button" 
                onClick={validateNickname} 
                className="check-button"
                disabled={!nicknameLengthOk}
              >
                중복 확인
              </button>
            </div>
            {showNicknameMessage && trimmedNickname !== '' && (
              <p className={nicknameLengthOk ? 'success-text' : 'error-text'}>
                {nicknameLengthOk ? '올바른 형식입니다. 중복 확인을 눌러주세요.' : '닉네임은 2~14자여야 합니다.'}
              </p>
            )}
            {nicknameChecked && (
              <p className={nicknameAvailable ? 'success-text' : 'error-text'}>
                {nicknameAvailable ? '사용 가능한 닉네임입니다.' : '이미 사용 중인 닉네임입니다.'}
              </p>
            )}
          </div>

          <motion.button 
            className="signup-button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={!canSubmit}
          >
            회원가입
          </motion.button>
        </form>
        <p className="signup-footer">
          이미 계정이 있나요? <Link to="/login">로그인</Link>
        </p>
      </motion.div>
    </div>
  );
};

export default Signup;
