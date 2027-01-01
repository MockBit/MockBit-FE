import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { AuthContext } from '../Login/AuthContext';
import { useToast } from '../Toast/ToastContext';
import { changePassword } from '../api/users';
import PasswordField from './PasswordField';
import { PASSWORD_RULE_TEXT, isValidPassword } from './passwordRule';
import './MyAccount.css';

const ACCOUNT_PATH = '/me';
const CHANGE_PASSWORD_PATH = '/me/password';

// 서버가 응답한 오류면 그 메시지를, 연결 실패면 안내 문구를 보여 준다.
const errorText = (error) => (error.status ? error.message : '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.');

// 비밀번호 변경 폼. 바꾸는 데 성공하면 onChanged를 부른다.
const PasswordForm = ({ onChanged }) => {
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
        } catch (error) {
            console.error('비밀번호 변경 오류:', error);
            showToast(errorText(error), 'error');
            setSubmitting(false);
            return;
        }
        showToast('비밀번호가 변경되었습니다. 다른 기기에서는 로그아웃됩니다.', 'success');
        onChanged();
    };

    return (
        <form className="myinfo-form" onSubmit={handleSubmit} noValidate>
            <p className="myinfo-text myinfo-notice">비밀번호를 바꾸면 다른 기기에서는 로그아웃됩니다.</p>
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
            <div className="myinfo-form-actions">
                <button type="submit" className="myinfo-button" disabled={submitting}>
                    비밀번호 변경
                </button>
                <Link to={ACCOUNT_PATH} className="myinfo-button secondary">
                    취소
                </Link>
            </div>
        </form>
    );
};

// 비밀번호 변경 화면. 내 정보 화면의 "비밀번호 변경" 버튼으로 들어오고, 바꾸고 나면 내 정보로 돌아간다.
const ChangePassword = () => {
    const navigate = useNavigate();
    const { isLoggedIn, authChecked } = useContext(AuthContext);

    const renderBody = () => {
        if (!authChecked) return <div className="myinfo-state">로그인 상태를 확인하는 중입니다...</div>;
        if (!isLoggedIn) {
            return (
                <div className="myinfo-card myinfo-state">
                    <p>로그인 후 비밀번호를 변경할 수 있습니다.</p>
                    {/* 로그인을 마치면 이 화면으로 돌아온다. */}
                    <Link to="/login" state={{ from: CHANGE_PASSWORD_PATH }} className="myinfo-button">
                        로그인하기
                    </Link>
                </div>
            );
        }
        return (
            <section className="myinfo-card" aria-labelledby="change-password-title">
                <PasswordForm onChanged={() => navigate(ACCOUNT_PATH)} />
            </section>
        );
    };

    return (
        <div className="myinfo-page">
            <Link to={ACCOUNT_PATH} className="myinfo-back">
                <ChevronLeft size={16} aria-hidden="true" />
                내 정보
            </Link>
            <h2 id="change-password-title" className="myinfo-title">
                비밀번호 변경
            </h2>
            {renderBody()}
        </div>
    );
};

export default ChangePassword;
