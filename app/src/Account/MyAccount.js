import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import Modal from '../Modal/Modal';
import Avatar from '../Profile/Avatar';
import { useToast } from '../Toast/ToastContext';
import {
    changeNickname,
    changePassword,
    deleteAccount,
    deleteProfileImage,
    fetchMe,
    uploadProfileImage,
} from '../api/users';
import { PASSWORD_RULE_TEXT, isValidPassword } from './passwordRule';
import { IMAGE_RULE_TEXT, prepareProfileImage } from './profileImage';
import './MyAccount.css';

const NICKNAME_MIN = 2;
const NICKNAME_MAX = 14;

// 서버가 응답한 오류면 그 메시지를, 연결 실패면 안내 문구를 보여 준다.
const errorText = (error) => (error.status ? error.message : '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.');

const PasswordField = ({ id, label, value, onChange, autoComplete, hint }) => (
    <div className="myinfo-field">
        <label htmlFor={id}>{label}</label>
        <input
            id={id}
            type="password"
            autoComplete={autoComplete}
            value={value}
            onChange={(event) => onChange(event.target.value)}
        />
        {hint}
    </div>
);

// 프로필 사진: 등록·변경(같은 동작)과 삭제. 삭제하면 기본 프로필로 돌아간다.
// 바뀐 계정을 onChange로 알린다.
const ProfilePhoto = ({ account, onChange }) => {
    const showToast = useToast();
    const fileInput = useRef(null);
    const [busy, setBusy] = useState(false);

    const handleFile = async (event) => {
        const file = event.target.files[0];
        // 같은 파일을 다시 골라도 change가 일어나도록 비워 둔다.
        event.target.value = '';
        if (!file) return;

        setBusy(true);
        try {
            const prepared = await prepareProfileImage(file);
            onChange(await uploadProfileImage(prepared));
            showToast('프로필 사진을 바꿨습니다.', 'success');
        } catch (error) {
            console.error('프로필 사진 올리기 오류:', error);
            // 서버 응답이 없는 오류 중 TypeError는 연결 실패, 그 밖에는 사진을 준비하다 생긴 안내 문구다.
            showToast(error instanceof TypeError ? errorText(error) : error.message, 'error');
        } finally {
            setBusy(false);
        }
    };

    const handleDelete = async () => {
        setBusy(true);
        try {
            onChange(await deleteProfileImage());
            showToast('프로필 사진을 지우고 기본 프로필로 바꿨습니다.', 'success');
        } catch (error) {
            console.error('프로필 사진 삭제 오류:', error);
            showToast(errorText(error), 'error');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="myinfo-photo">
            <Avatar user={account} size={72} label={`${account.nickname} 프로필 사진`} />
            <div className="myinfo-photo-actions">
                <div className="myinfo-photo-buttons">
                    <button
                        type="button"
                        className="myinfo-button secondary small"
                        disabled={busy}
                        onClick={() => fileInput.current.click()}
                    >
                        {account.profileImageUrl ? '사진 변경' : '사진 등록'}
                    </button>
                    {account.profileImageUrl && (
                        <button type="button" className="myinfo-button text small" disabled={busy} onClick={handleDelete}>
                            사진 삭제
                        </button>
                    )}
                </div>
                <p className="myinfo-hint">{IMAGE_RULE_TEXT}</p>
            </div>
            <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="myinfo-file"
                aria-label="프로필 사진 파일"
                tabIndex={-1}
                onChange={handleFile}
            />
        </div>
    );
};

// 닉네임 한 줄. "변경"을 누르면 그 자리에서 고칠 수 있다.
const NicknameRow = ({ account, onChange }) => {
    const showToast = useToast();
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const startEditing = () => {
        setValue(account.nickname);
        setEditing(true);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const nickname = value.trim();
        if (nickname.length < NICKNAME_MIN || nickname.length > NICKNAME_MAX) {
            showToast(`닉네임은 ${NICKNAME_MIN}~${NICKNAME_MAX}자여야 합니다.`, 'warning');
            return;
        }
        if (nickname === account.nickname) {
            setEditing(false);
            return;
        }
        setSubmitting(true);
        try {
            onChange(await changeNickname(nickname));
            setEditing(false);
            showToast('닉네임을 바꿨습니다.', 'success');
        } catch (error) {
            console.error('닉네임 변경 오류:', error);
            showToast(errorText(error), 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (!editing) {
        return (
            <div>
                <dt>닉네임</dt>
                <dd>
                    {account.nickname}
                    <button type="button" className="myinfo-button text small" onClick={startEditing}>
                        변경
                    </button>
                </dd>
            </div>
        );
    }

    return (
        <div className="myinfo-nickname-edit">
            <dt>
                <label htmlFor="nickname-input">닉네임</label>
            </dt>
            <dd>
                <form onSubmit={handleSubmit} noValidate>
                    <input
                        id="nickname-input"
                        type="text"
                        value={value}
                        maxLength={NICKNAME_MAX}
                        autoFocus
                        autoComplete="nickname"
                        onChange={(event) => setValue(event.target.value)}
                    />
                    <button type="submit" className="myinfo-button small" disabled={submitting}>
                        저장
                    </button>
                    <button type="button" className="myinfo-button secondary small" onClick={() => setEditing(false)}>
                        취소
                    </button>
                </form>
                <p className="myinfo-hint">
                    {NICKNAME_MIN}~{NICKNAME_MAX}자. 랭킹과 커뮤니티에 이 이름으로 보입니다.
                </p>
            </dd>
        </div>
    );
};

// 비밀번호 변경. 성공하면 입력칸을 비운다.
const PasswordForm = () => {
    const showToast = useToast();
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const mismatch = confirmPassword !== '' && newPassword !== confirmPassword;

    const validate = () => {
        if (currentPassword === '') return '현재 비밀번호를 입력해주세요.';
        if (!isValidPassword(newPassword)) return `새 비밀번호는 ${PASSWORD_RULE_TEXT}이어야 합니다.`;
        if (newPassword !== confirmPassword) return '새 비밀번호와 확인이 일치하지 않습니다.';
        if (newPassword === currentPassword) return '새 비밀번호가 현재 비밀번호와 같습니다.';
        return null;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const problem = validate();
        if (problem) {
            showToast(problem, 'warning');
            return;
        }
        setSubmitting(true);
        try {
            await changePassword(currentPassword, newPassword);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            showToast('비밀번호가 변경되었습니다.', 'success');
        } catch (error) {
            console.error('비밀번호 변경 오류:', error);
            showToast(errorText(error), 'error');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form className="myinfo-form" onSubmit={handleSubmit} noValidate>
            <PasswordField
                id="current-password"
                label="현재 비밀번호"
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
            />
            <PasswordField
                id="new-password"
                label="새 비밀번호"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
                hint={<p className="myinfo-hint">{PASSWORD_RULE_TEXT}</p>}
            />
            <PasswordField
                id="confirm-password"
                label="새 비밀번호 확인"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
                hint={
                    mismatch && (
                        <p className="myinfo-hint error" role="status">
                            새 비밀번호와 일치하지 않습니다.
                        </p>
                    )
                }
            />
            <button type="submit" className="myinfo-button" disabled={submitting}>
                비밀번호 변경
            </button>
        </form>
    );
};

// 회원 탈퇴 확인 창. 비밀번호를 다시 입력해야 탈퇴된다. 성공하면 onDeleted를 부른다.
const DeleteAccountModal = ({ onClose, onDeleted }) => {
    const showToast = useToast();
    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (password === '') {
            showToast('비밀번호를 입력해주세요.', 'warning');
            return;
        }
        setSubmitting(true);
        try {
            await deleteAccount(password);
        } catch (error) {
            console.error('회원 탈퇴 오류:', error);
            showToast(errorText(error), 'error');
            setSubmitting(false);
            return;
        }
        onDeleted();
    };

    return (
        <Modal title="회원 탈퇴" onClose={onClose}>
            <form onSubmit={handleSubmit} noValidate>
                <p className="myinfo-warning" role="alert">
                    탈퇴하면 되돌릴 수 없습니다. 잔고, 포지션, 미체결 주문, 거래 기록이 모두 삭제됩니다.
                </p>
                <PasswordField
                    id="delete-password"
                    label="비밀번호 확인"
                    value={password}
                    onChange={setPassword}
                    autoComplete="current-password"
                />
                <div className="modal-buttons">
                    <button type="submit" className="modal-danger-button" disabled={submitting}>
                        탈퇴하기
                    </button>
                    <button type="button" className="modal-secondary-button" onClick={onClose}>
                        취소
                    </button>
                </div>
            </form>
        </Modal>
    );
};

// 내 정보 화면: 아이디·닉네임, 비밀번호 변경, 회원 탈퇴. 로그인한 사용자만 쓴다.
const MyAccount = () => {
    const navigate = useNavigate();
    const { isLoggedIn, authChecked, setIsLoggedIn, setUserId, setProfile } = useContext(AuthContext);
    const showToast = useToast();
    const [retryCount, setRetryCount] = useState(0);
    const [account, setAccount] = useState({ status: 'loading', data: null, message: '' });
    const [showDelete, setShowDelete] = useState(false);

    useEffect(() => {
        // 로그인 여부를 확인하기 전이거나 비로그인이면 조회하지 않는다.
        if (!authChecked || !isLoggedIn) return undefined;

        let cancelled = false;
        setAccount({ status: 'loading', data: null, message: '' });
        fetchMe()
            .then((data) => {
                if (!cancelled) setAccount({ status: 'ready', data, message: '' });
            })
            .catch((error) => {
                if (cancelled) return;
                console.error('내 정보 조회 오류:', error);
                setAccount({
                    // 로그인이 만료된 경우(401)에는 오류 대신 로그인 안내를 보여 준다.
                    status: error.status === 401 ? 'unauthorized' : 'error',
                    data: null,
                    message: error.status
                        ? error.message
                        : '내 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.',
                });
            });

        return () => {
            cancelled = true;
        };
    }, [authChecked, isLoggedIn, retryCount]);

    const handleDeleted = () => {
        showToast('회원 탈퇴가 완료되었습니다.', 'success');
        navigate('/');
        setIsLoggedIn(false);
        setUserId(null);
    };

    // 닉네임이나 프로필 사진이 바뀌면 이 화면과 내비게이션에 같이 반영한다.
    const applyAccount = (data) => {
        setAccount({ status: 'ready', data, message: '' });
        setProfile(data);
    };

    const needsLogin = authChecked && (!isLoggedIn || account.status === 'unauthorized');

    const renderAccount = () => {
        if (account.status === 'error') {
            return (
                <div className="myinfo-state" role="alert">
                    <p>{account.message}</p>
                    <button className="myinfo-button secondary" onClick={() => setRetryCount((count) => count + 1)}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (!account.data) return <div className="myinfo-state">내 정보를 불러오는 중입니다...</div>;
        return (
            <>
                <ProfilePhoto account={account.data} onChange={applyAccount} />
                <dl className="myinfo-list">
                    <div>
                        <dt>아이디</dt>
                        <dd>{account.data.userid}</dd>
                    </div>
                    <NicknameRow account={account.data} onChange={applyAccount} />
                </dl>
                <Link to={`/community/users/${account.data.id}`} className="myinfo-link">
                    커뮤니티 프로필 보기
                </Link>
            </>
        );
    };

    const renderBody = () => {
        if (!authChecked) return <div className="myinfo-state">내 정보를 불러오는 중입니다...</div>;
        if (needsLogin) {
            return (
                <div className="myinfo-card myinfo-state">
                    <p>로그인 후 내 정보를 확인할 수 있습니다.</p>
                    <Link to="/login" className="myinfo-button">로그인하기</Link>
                </div>
            );
        }
        return (
            <>
                <section className="myinfo-card" aria-labelledby="myinfo-account-title">
                    <h3 id="myinfo-account-title">프로필</h3>
                    {renderAccount()}
                </section>

                <section className="myinfo-card" aria-labelledby="myinfo-password-title">
                    <h3 id="myinfo-password-title">비밀번호 변경</h3>
                    <PasswordForm />
                </section>

                <section className="myinfo-card" aria-labelledby="myinfo-delete-title">
                    <h3 id="myinfo-delete-title">회원 탈퇴</h3>
                    <p className="myinfo-text">
                        탈퇴하면 잔고, 포지션, 미체결 주문, 거래 기록이 모두 삭제되며 되돌릴 수 없습니다.
                    </p>
                    <button className="myinfo-button danger" onClick={() => setShowDelete(true)}>
                        회원 탈퇴
                    </button>
                </section>
            </>
        );
    };

    return (
        <div className="myinfo-page">
            <h2 className="myinfo-title">내 정보</h2>
            {renderBody()}
            {showDelete && <DeleteAccountModal onClose={() => setShowDelete(false)} onDeleted={handleDeleted} />}
        </div>
    );
};

export default MyAccount;
