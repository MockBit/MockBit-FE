import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AuthContext } from '../Login/AuthContext';
import useRequireLogin from '../Login/useRequireLogin';
import Avatar from '../Profile/Avatar';
import { fetchCommunityProfile, fetchUserPosts, fetchUserReposts } from '../api/community';
import FollowButton from './FollowButton';
import FollowListModal from './FollowListModal';
import MoreMenu from './MoreMenu';
import PostList from './PostList';
import ReportModal from './ReportModal';
import { SuspensionBanner } from './SuspensionContext';
import usePagedList from './usePagedList';
import { errorText } from './errorText';
import './Community.css';

const postKey = (post) => post.id;

// 프로필의 글 탭. 탭을 늘리려면 항목만 더하면 된다.
const TABS = [
    { value: 'posts', label: '글', fetch: fetchUserPosts, emptyText: '아직 쓴 글이 없습니다.' },
    { value: 'reposts', label: '리포스트', fetch: fetchUserReposts, emptyText: '아직 리포스트한 글이 없습니다.' },
];

// 사용자 프로필: /community/users/:userId
const UserProfile = ({ userId }) => {
    const { authChecked } = useContext(AuthContext);
    const requireLogin = useRequireLogin();
    // { status: 'loading' | 'ready' | 'error', data, error }
    const [profile, setProfile] = useState({ status: 'loading', data: null, error: null });
    const [retryCount, setRetryCount] = useState(0);
    const [tab, setTab] = useState(TABS[0].value);
    // 열려 있는 목록 창: 'followers' | 'following' | null
    const [listKind, setListKind] = useState(null);
    const [reporting, setReporting] = useState(false);
    const activeTab = TABS.find((item) => item.value === tab);

    useEffect(() => {
        if (!authChecked) return undefined;
        let cancelled = false;
        setProfile({ status: 'loading', data: null, error: null });
        fetchCommunityProfile(userId)
            .then((data) => {
                if (!cancelled) setProfile({ status: 'ready', data, error: null });
            })
            .catch((error) => {
                console.error('프로필 조회 오류:', error);
                if (!cancelled) setProfile({ status: 'error', data: null, error });
            });
        return () => {
            cancelled = true;
        };
    }, [userId, authChecked, retryCount]);

    const fetchPage = useCallback(
        async (cursor) => {
            const data = await activeTab.fetch(userId, cursor);
            return { items: data.posts, nextCursor: data.nextCursor };
        },
        [activeTab, userId]
    );
    const list = usePagedList(fetchPage, postKey, profile.status === 'ready');

    const patchProfile = (patch) =>
        setProfile((prev) => (prev.data ? { ...prev, data: { ...prev.data, ...patch(prev.data) } } : prev));

    const backLink = (
        <Link to="/community" className="community-back">
            <ArrowLeft size={16} /> 커뮤니티
        </Link>
    );

    if (profile.status !== 'ready') {
        // 없는 사용자이거나, 주소의 사용자 번호가 숫자가 아닌 경우(REQUEST_NOT_READABLE)
        const notFound = profile.error && ['USER_NOT_FOUND', 'REQUEST_NOT_READABLE'].includes(profile.error.code);
        return (
            <div className="community-page">
                {backLink}
                <div className="community-state" role={profile.status === 'error' ? 'alert' : undefined}>
                    {profile.status === 'loading' ? (
                        <p>프로필을 불러오는 중입니다...</p>
                    ) : (
                        <>
                            <p>{notFound ? '사용자를 찾을 수 없습니다. 탈퇴했거나 없는 사용자입니다.' : errorText(profile.error)}</p>
                            {!notFound && (
                                <button
                                    type="button"
                                    className="community-button ghost"
                                    onClick={() => setRetryCount((count) => count + 1)}
                                >
                                    다시 시도
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>
        );
    }

    const user = profile.data;

    return (
        <div className="community-page">
            {backLink}
            <SuspensionBanner />

            <section className="profile-card" aria-label={`${user.nickname} 프로필`}>
                <Avatar user={user} size={72} label={`${user.nickname} 프로필 사진`} />
                <div className="profile-info">
                    <div className="profile-heading">
                        <h2 className="profile-nickname">{user.nickname}</h2>
                        {user.me ? (
                            <Link to="/me" className="community-button ghost small">
                                프로필 수정
                            </Link>
                        ) : (
                            <span className="profile-actions">
                                <FollowButton
                                    userId={user.userId}
                                    nickname={user.nickname}
                                    following={user.following}
                                    onChange={(result) => patchProfile(() => result)}
                                />
                                <MoreMenu
                                    label="프로필 더보기"
                                    items={[
                                        {
                                            label: '신고',
                                            onSelect: () => {
                                                if (requireLogin()) setReporting(true);
                                            },
                                        },
                                    ]}
                                />
                            </span>
                        )}
                    </div>
                    <ul className="profile-stats">
                        <li>
                            <strong>{user.postCount.toLocaleString()}</strong> 글
                        </li>
                        <li>
                            <button type="button" onClick={() => setListKind('followers')}>
                                <strong>{user.followerCount.toLocaleString()}</strong> 팔로워
                            </button>
                        </li>
                        <li>
                            <button type="button" onClick={() => setListKind('following')}>
                                <strong>{user.followingCount.toLocaleString()}</strong> 팔로잉
                            </button>
                        </li>
                    </ul>
                </div>
            </section>

            <div className="community-toolbar">
                <div className="community-tabs" role="tablist" aria-label="글 종류">
                    {TABS.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            role="tab"
                            aria-selected={tab === item.value}
                            className={tab === item.value ? 'active' : ''}
                            onClick={() => setTab(item.value)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            </div>

            <PostList
                list={list}
                emptyText={activeTab.emptyText}
                onDeleted={() => {
                    // 내 글 탭에서 지운 글만 글 수에서 뺀다 (리포스트 탭의 글은 다른 사람 글일 수 있다).
                    if (tab === 'posts') patchProfile((data) => ({ postCount: Math.max(0, data.postCount - 1) }));
                }}
            />

            {reporting && (
                <ReportModal
                    target={{ type: 'USER', id: user.userId, summary: `${user.nickname}님을 신고합니다.` }}
                    onClose={() => setReporting(false)}
                />
            )}

            {listKind && (
                <FollowListModal
                    userId={user.userId}
                    kind={listKind}
                    onClose={() => setListKind(null)}
                    onFollowChange={(following) => {
                        // 내 프로필에서 목록의 사용자를 팔로우하거나 취소하면 내 팔로잉 수가 달라진다.
                        if (user.me) {
                            patchProfile((data) => ({ followingCount: Math.max(0, data.followingCount + (following ? 1 : -1)) }));
                        }
                    }}
                />
            )}
        </div>
    );
};

// 다른 사용자의 프로필로 옮겨 가면 화면을 처음 상태로 다시 만든다.
const UserProfileRoute = () => {
    const { userId } = useParams();
    return <UserProfile key={userId} userId={userId} />;
};

export default UserProfileRoute;
