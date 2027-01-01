import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { apiUrl } from '../config';
import { useToast } from '../Toast/ToastContext';
import { isValidPassword } from '../Account/passwordRule';
import DefaultAvatarPicker from '../Profile/DefaultAvatarPicker';
import { checkNickname, fetchDefaultProfileOptions, fetchRandomNickname } from '../api/users';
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
  // 기본 프로필 사진 목록([{ key, name, imageUrl }])과 고른 사진의 key.
  // 목록을 받지 못하면 고르는 칸을 그리지 않고, 서버가 무작위로 정하게 둔다.
  const [avatars, setAvatars] = useState([]);
  const [avatarKey, setAvatarKey] = useState(null);
  // 기본 프로필의 배경으로 고를 수 있는 색상([{ key, name, hex }])과 고른 색상의 key (null이면 사진의 기본 배경).
  const [avatarColors, setAvatarColors] = useState([]);
  const [avatarColor, setAvatarColor] = useState(null);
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

  // 기본 프로필 사진을 받아 하나를 무작위로 골라 둔다.
  useEffect(() => {
    let cancelled = false;
    fetchDefaultProfileOptions()
      .then(({ images, colors }) => {
        if (cancelled || images.length === 0) return;
        setAvatars(images);
        setAvatarColors(colors);
        setAvatarKey(images[Math.floor(Math.random() * images.length)].key);
      })
      .catch((error) => console.error('기본 프로필 목록 조회 오류:', error));
    return () => {
      cancelled = true;
    };
  }, []);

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
        // 닉네임을 비웠거나 프로필 사진을 고르지 못했으면 보내지 않는다 (서버가 정한다).
        body: JSON.stringify({
          userid,
          password,
          ...(trimmedNickname && { nickname: trimmedNickname }),
          ...(avatarKey && { profileImage: avatarKey }),
          // 배경 색상은 프로필 사진과 함께 골랐을 때만 보낸다.
          ...(avatarKey && avatarColor && { profileColor: avatarColor }),
        }),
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

          {avatars.length > 0 && (
            <div className="input-group">
              <span className="input-label">프로필 사진</span>
              <DefaultAvatarPicker
                images={avatars}
                value={avatarKey}
                onChange={setAvatarKey}
                colors={avatarColors}
                color={avatarColor}
                onColorChange={setAvatarColor}
                name="signup-avatar"
              />
              <p className="hint-text">가입한 뒤 내 정보에서 바꾸거나 직접 사진을 올릴 수 있습니다.</p>
            </div>
          )}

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
