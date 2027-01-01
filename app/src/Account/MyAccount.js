import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, RefreshCw } from 'lucide-react';
import FollowListModal from '../Community/FollowListModal';
import PostListModal from '../Community/PostListModal';
import { AuthContext } from '../Login/AuthContext';
import Modal from '../Modal/Modal';
import Avatar from '../Profile/Avatar';
import DefaultAvatarPicker from '../Profile/DefaultAvatarPicker';
import { useToast } from '../Toast/ToastContext';
import { fetchCommunityProfile } from '../api/community';
import {
    changeNickname,
    deleteAccount,
    deleteProfileImage,
    fetchDefaultProfileOptions,
    fetchMe,
    fetchRandomNickname,
    parseDefaultProfileImage,
    setDefaultProfileImage,
    uploadProfileImage,
} from '../api/users';
import PasswordField from './PasswordField';
import { IMAGE_RULE_TEXT, prepareProfileImage } from './profileImage';
import './MyAccount.css';

const NICKNAME_MIN = 2;
const NICKNAME_MAX = 14;

// 서버가 응답한 오류면 그 메시지를, 연결 실패면 안내 문구를 보여 준다.
const errorText = (error) => (error.status ? error.message : '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.');

// 프로필 사진 변경 창. 위에서 기본 프로필(사진과 배경 색상)을 고르고, 그 아래에서 내 사진을 올리거나 지운다.
// 사진이 바뀌면 바뀐 계정을 onChange로 알리고 닫는다.
const ProfilePhotoModal = ({ account, onClose, onChange }) => {
    const showToast = useToast();
    const fileInput = useRef(null);
    // { status: 'loading' | 'ready' | 'error', images, colors, message }
    const [options, setOptions] = useState({ status: 'loading', images: [], colors: [], message: '' });
    const [retryCount, setRetryCount] = useState(0);
    // 고른 기본 프로필의 key와 배경 색상의 key (색상이 null이면 사진의 기본 배경)
    const [selected, setSelected] = useState(null);
    const [color, setColor] = useState(null);
    // 지금 쓰고 있는 기본 프로필({ key, color }). 기본 프로필을 쓰고 있지 않으면 null.
    const [current, setCurrent] = useState(null);
    // 진행 중인 일: 'default' | 'upload' | 'delete' | null
    const [busy, setBusy] = useState(null);
    const currentUrl = account.profileImageUrl;

    useEffect(() => {
        let cancelled = false;
        setOptions({ status: 'loading', images: [], colors: [], message: '' });
        fetchDefaultProfileOptions()
            .then(({ images, colors }) => {
                if (cancelled) return;
                setOptions({ status: 'ready', images, colors, message: '' });
                // 지금 쓰는 사진이 기본 프로필이면 그 사진과 배경 색상을 골라 둔다.
                const parsed = parseDefaultProfileImage(currentUrl, images);
                const inUse = parsed && {
                    key: parsed.key,
                    color: colors.some((item) => item.key === parsed.color) ? parsed.color : null,
                };
                setCurrent(inUse);
                setSelected(inUse ? inUse.key : null);
                setColor(inUse ? inUse.color : null);
            })
            .catch((error) => {
                console.error('기본 프로필 목록 조회 오류:', error);
                if (!cancelled) setOptions({ status: 'error', images: [], colors: [], message: errorText(error) });
            });
        return () => {
            cancelled = true;
        };
    }, [currentUrl, retryCount]);

    // 일이 끝나면 바뀐 계정을 알리고 창을 닫는다. 실패하면 알리고 창은 그대로 둔다.
    const run = async (kind, task, doneText, failText) => {
        setBusy(kind);
        try {
            onChange(await task());
            showToast(doneText, 'success');
            onClose();
        } catch (error) {
            console.error(failText, error);
            // 서버 응답이 없는 오류 중 TypeError는 연결 실패, 그 밖에는 사진을 준비하다 생긴 안내 문구다.
            showToast(error.status || error instanceof TypeError ? errorText(error) : error.message, 'error');
            setBusy(null);
        }
    };

    const unchanged = current !== null && current.key === selected && current.color === color;

    const handleSubmit = (event) => {
        event.preventDefault();
        if (!selected || busy || unchanged) return;
        run('default', () => setDefaultProfileImage(selected, color), '프로필 사진을 바꿨습니다.', '기본 프로필 변경 오류:');
    };

    const handleFile = (event) => {
        const file = event.target.files[0];
        // 같은 파일을 다시 골라도 change가 일어나도록 비워 둔다.
        event.target.value = '';
        if (!file || busy) return;
        run(
            'upload',
            async () => uploadProfileImage(await prepareProfileImage(file)),
            '프로필 사진을 바꿨습니다.',
            '프로필 사진 올리기 오류:'
        );
    };

    const handleDelete = () => {
        if (busy) return;
        run('delete', deleteProfileImage, '프로필 사진을 지웠습니다.', '프로필 사진 삭제 오류:');
    };

    const renderPicker = () => {
        if (options.status === 'loading') return <p className="myinfo-hint">기본 프로필을 불러오는 중입니다...</p>;
        if (options.status === 'error' || options.images.length === 0) {
            return (
                <div className="myinfo-state" role="alert">
                    <p>{options.message || '고를 수 있는 기본 프로필이 없습니다.'}</p>
                    <button
                        type="button"
                        className="myinfo-button secondary small"
                        onClick={() => setRetryCount((count) => count + 1)}
                    >
                        다시 시도
                    </button>
                </div>
            );
        }
        return (
            <DefaultAvatarPicker
                images={options.images}
                value={selected}
                onChange={setSelected}
                colors={options.colors}
                color={color}
                onColorChange={setColor}
                disabled={busy !== null}
                name="myinfo-avatar"
            />
        );
    };

    return (
        <Modal title="프로필 사진 변경" onClose={onClose}>
            <form onSubmit={handleSubmit} noValidate>
                <section className="myinfo-photo-section" aria-labelledby="photo-default-title">
                    <h4 id="photo-default-title">기본 프로필에서 고르기</h4>
                    {renderPicker()}
                    <button
                        type="submit"
                        className="myinfo-button small"
                        disabled={!selected || busy !== null || unchanged}
                    >
                        {busy === 'default' ? '바꾸는 중...' : '이 사진으로 바꾸기'}
                    </button>
                </section>

                <section className="myinfo-photo-section" aria-labelledby="photo-upload-title">
                    <h4 id="photo-upload-title">내 사진 올리기</h4>
                    <div className="myinfo-photo-buttons">
                        <button
                            type="button"
                            className="myinfo-button secondary small"
                            disabled={busy !== null}
                            onClick={() => fileInput.current.click()}
                        >
                            {busy === 'upload' ? '올리는 중...' : '사진 올리기'}
                        </button>
                        {account.profileImageUrl && (
                            <button
                                type="button"
                                className="myinfo-button text small"
                                disabled={busy !== null}
                                onClick={handleDelete}
                            >
                                {busy === 'delete' ? '지우는 중...' : '사진 삭제'}
                            </button>
                        )}
                    </div>
                    <p className="myinfo-hint">{IMAGE_RULE_TEXT}</p>
                    <input
                        ref={fileInput}
                        type="file"
                        accept="image/*"
                        className="myinfo-file"
                        aria-label="프로필 사진 파일"
                        tabIndex={-1}
                        onChange={handleFile}
                    />
                </section>

                <div className="modal-buttons">
                    <button type="button" className="modal-secondary-button myinfo-modal-close" onClick={onClose}>
                        닫기
                    </button>
                </div>
            </form>
        </Modal>
    );
};

// 프로필 사진. 마우스를 올리면 카메라 아이콘이 보이고, 누르면 프로필 사진 변경 창이 뜬다.
// 바뀐 계정을 onChange로 알린다.
const ProfilePhoto = ({ account, onChange }) => {
    const [changing, setChanging] = useState(false);

    return (
        <>
            <button
                type="button"
                className="myinfo-avatar-button"
                aria-label="프로필 사진 변경"
                title="프로필 사진 변경"
                onClick={() => setChanging(true)}
            >
                <Avatar user={account} size={84} />
                <span className="myinfo-avatar-overlay" aria-hidden="true">
                    <Camera />
                </span>
            </button>
            {changing && <ProfilePhotoModal account={account} onClose={() => setChanging(false)} onChange={onChange} />}
        </>
    );
};

// 닉네임 한 줄. "변경"을 누르면 그 자리에서 고칠 수 있다.
const NicknameRow = ({ account, onChange }) => {
    const showToast = useToast();
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [generating, setGenerating] = useState(false);
    // 사용자가 입력칸을 직접 고쳤는지. 고친 뒤에는 자동으로 만든 닉네임으로 덮어쓰지 않는다.
    const edited = useRef(false);
    // 편집을 열고 닫을 때마다 올린다. 편집을 닫은 뒤에 도착한 닉네임을 버리는 데 쓴다.
    const editRound = useRef(0);

    // 서버가 지금 쓰이지 않는 닉네임을 하나 만들어 입력칸에 넣는다 (회원가입 화면과 같다, 예: "순조로운말123").
    // quiet면 편집을 열면서 자동으로 채우는 것이라, 실패해도 알리지 않고 지금 닉네임을 넣어 둔다.
    const generateNickname = async ({ quiet }) => {
        const round = editRound.current;
        setGenerating(true);
        try {
            const generated = await fetchRandomNickname();
            if (editRound.current !== round || (quiet && edited.current)) return;
            edited.current = false;
            setValue(generated);
        } catch (error) {
            console.error('닉네임 생성 오류:', error);
            if (editRound.current !== round) return;
            if (!quiet) showToast(error.status ? error.message : '닉네임을 만들지 못했습니다. 직접 입력해주세요.', 'error');
            else if (!edited.current) setValue(account.nickname);
        } finally {
            if (editRound.current === round) setGenerating(false);
        }
    };

    const startEditing = () => {
        editRound.current += 1;
        edited.current = false;
        setValue('');
        setEditing(true);
        generateNickname({ quiet: true });
    };

    const stopEditing = () => {
        editRound.current += 1;
        setGenerating(false);
        setEditing(false);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const nickname = value.trim();
        if (nickname.length < NICKNAME_MIN || nickname.length > NICKNAME_MAX) {
            showToast(`닉네임은 ${NICKNAME_MIN}~${NICKNAME_MAX}자여야 합니다.`, 'warning');
            return;
        }
        if (nickname === account.nickname) {
            stopEditing();
            return;
        }
        setSubmitting(true);
        try {
            onChange(await changeNickname(nickname));
            stopEditing();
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
                    <div className="myinfo-nickname-input">
                        <input
                            id="nickname-input"
                            type="text"
                            value={value}
                            maxLength={NICKNAME_MAX}
                            autoFocus
                            autoComplete="nickname"
                            placeholder={generating ? '닉네임을 만드는 중...' : '새 닉네임'}
                            onChange={(event) => {
                                edited.current = true;
                                setValue(event.target.value);
                            }}
                        />
                        <button
                            type="button"
                            className="myinfo-nickname-random"
                            onClick={() => generateNickname({ quiet: false })}
                            disabled={generating}
                            aria-label="닉네임 다시 생성"
                            title="닉네임 다시 생성"
                        >
                            <RefreshCw size={16} className={generating ? 'spinning' : ''} />
                        </button>
                    </div>
                    <button type="submit" className="myinfo-button small" disabled={submitting}>
                        저장
                    </button>
                    <button type="button" className="myinfo-button secondary small" onClick={stopEditing}>
                        취소
                    </button>
                </form>
                <p className="myinfo-hint">
                    {NICKNAME_MIN}~{NICKNAME_MAX}자. 랭킹과 커뮤니티에 이 이름으로 보입니다. 자동으로 만든 닉네임은 고쳐 쓰거나
                    다시 만들 수 있습니다.
                </p>
            </dd>
        </div>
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

// 프로필 사진 옆에 보이는 숫자 버튼들. 누르면 그 목록 창이 뜬다.
const STATS = [
    { kind: 'posts', label: '글', countKey: 'postCount' },
    { kind: 'followers', label: '팔로워', countKey: 'followerCount' },
    { kind: 'following', label: '팔로잉', countKey: 'followingCount' },
];

const EMPTY_COUNTS = { postCount: 0, followerCount: 0, followingCount: 0 };

// 내 글·팔로워·팔로잉 수를 읽어 온다 (커뮤니티 프로필과 같은 값).
// 돌려주는 값: { counts: { status: 'loading' | 'ready' | 'error', postCount, followerCount, followingCount }, retry, addFollowing }
const useProfileCounts = (userId) => {
    const [counts, setCounts] = useState({ status: 'loading', ...EMPTY_COUNTS });
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        let cancelled = false;
        setCounts({ status: 'loading', ...EMPTY_COUNTS });
        fetchCommunityProfile(userId)
            .then((data) => {
                if (cancelled) return;
                setCounts({
                    status: 'ready',
                    postCount: data.postCount,
                    followerCount: data.followerCount,
                    followingCount: data.followingCount,
                });
            })
            .catch((error) => {
                console.error('글·팔로워·팔로잉 수 조회 오류:', error);
                if (!cancelled) setCounts({ status: 'error', ...EMPTY_COUNTS });
            });
        return () => {
            cancelled = true;
        };
    }, [userId, retryCount]);

    return {
        counts,
        retry: () => setRetryCount((value) => value + 1),
        // 목록 안에서 팔로우하거나 취소하면 내 팔로잉 수가 달라진다.
        addFollowing: (delta) =>
            setCounts((prev) => ({ ...prev, followingCount: Math.max(0, prev.followingCount + delta) })),
    };
};

// 계정 정보: 프로필 사진과 글·팔로워·팔로잉 수(누르면 목록 창이 뜬다), 아이디, 닉네임.
// 바뀐 계정을 onChange로 알린다.
const AccountInfo = ({ account, onChange }) => {
    const { counts, retry, addFollowing } = useProfileCounts(account.id);
    // 열려 있는 목록 창: 'posts' | 'followers' | 'following' | null
    const [listKind, setListKind] = useState(null);

    return (
        <>
            <div className="myinfo-photo">
                <ProfilePhoto account={account} onChange={onChange} />
                <div className="myinfo-stats">
                    {STATS.map(({ kind, label, countKey }) => (
                        <button
                            key={kind}
                            type="button"
                            className="myinfo-stat"
                            disabled={counts.status === 'loading'}
                            // 수를 불러오지 못했으면 누를 때 다시 불러온다.
                            onClick={() => (counts.status === 'error' ? retry() : setListKind(kind))}
                            title={counts.status === 'error' ? '다시 불러오기' : `${label} 목록 보기`}
                        >
                            <strong>{counts.status === 'ready' ? counts[countKey].toLocaleString() : '-'}</strong>
                            <span>{label}</span>
                        </button>
                    ))}
                </div>
            </div>
            {counts.status === 'error' && (
                <p className="myinfo-hint error myinfo-stats-error" role="alert">
                    글·팔로워·팔로잉 수를 불러오지 못했습니다. 숫자를 누르면 다시 불러옵니다.
                </p>
            )}
            <dl className="myinfo-list">
                <div>
                    <dt>아이디</dt>
                    <dd>{account.userid}</dd>
                </div>
                <NicknameRow account={account} onChange={onChange} />
            </dl>
            <Link to={`/community/users/${account.id}`} className="myinfo-link">
                커뮤니티 프로필 보기
            </Link>
            {listKind === 'posts' && <PostListModal userId={account.id} title="내가 쓴 글" onClose={() => setListKind(null)} />}
            {(listKind === 'followers' || listKind === 'following') && (
                <FollowListModal
                    userId={account.id}
                    kind={listKind}
                    onClose={() => setListKind(null)}
                    onFollowChange={(following) => addFollowing(following ? 1 : -1)}
                />
            )}
        </>
    );
};

// 내 정보 화면: 프로필(사진, 글·팔로워·팔로잉 수, 아이디, 닉네임), 비밀번호, 건의, 회원 탈퇴. 로그인한 사용자만 쓴다.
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
        return <AccountInfo account={account.data} onChange={applyAccount} />;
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
                    <h3 id="myinfo-password-title">비밀번호</h3>
                    <p className="myinfo-text">비밀번호를 바꾸면 다른 기기에서는 로그아웃됩니다.</p>
                    <Link to="/me/password" className="myinfo-button secondary">
                        비밀번호 변경
                    </Link>
                </section>

                <section className="myinfo-card" aria-labelledby="myinfo-suggestion-title">
                    <h3 id="myinfo-suggestion-title">건의</h3>
                    <p className="myinfo-text">필요한 기능, 오류, 불편한 점을 보내 주시면 관리자가 읽습니다.</p>
                    <Link to="/suggestions" className="myinfo-button secondary">
                        건의하기
                    </Link>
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
