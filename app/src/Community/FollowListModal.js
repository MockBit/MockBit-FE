import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../Modal/Modal';
import Avatar from '../Profile/Avatar';
import { fetchFollowers, fetchFollowing } from '../api/community';
import FollowButton from './FollowButton';
import LoadMore from './LoadMore';
import usePagedList from './usePagedList';
import { errorText } from './errorText';
import './Community.css';

const userKey = (user) => user.userId;

// 팔로워·팔로잉 목록 (커뮤니티 프로필, 내 정보). kind는 아래 KINDS의 키.
const KINDS = {
    followers: { title: '팔로워', fetch: fetchFollowers, emptyText: '아직 팔로워가 없습니다.' },
    following: { title: '팔로잉', fetch: fetchFollowing, emptyText: '아직 팔로우한 사용자가 없습니다.' },
};

// 목록 안에서 팔로우를 바꾸면 onFollowChange(팔로우 여부)로 알린다.
const FollowListModal = ({ userId, kind, onClose, onFollowChange }) => {
    const { title, fetch, emptyText } = KINDS[kind];
    const fetchPage = useCallback(
        async (cursor) => {
            const data = await fetch(userId, cursor);
            return { items: data.users, nextCursor: data.nextCursor };
        },
        [fetch, userId]
    );
    const list = usePagedList(fetchPage, userKey);

    const renderBody = () => {
        if (list.status === 'loading') return <p className="follow-list-state">불러오는 중입니다...</p>;
        if (list.status === 'error') {
            return (
                <div className="follow-list-state" role="alert">
                    <p>{errorText(list.error)}</p>
                    <button type="button" className="community-button ghost small" onClick={list.reload}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (list.items.length === 0) return <p className="follow-list-state">{emptyText}</p>;

        return (
            <>
                <ul className="follow-list">
                    {list.items.map((user) => (
                        <li key={user.userId}>
                            <Link to={`/community/users/${user.userId}`} className="follow-list-user" onClick={onClose}>
                                <Avatar user={user} size={36} />
                                <span className="follow-list-name">{user.nickname}</span>
                            </Link>
                            {user.me ? (
                                <span className="me-chip">나</span>
                            ) : (
                                <FollowButton
                                    small
                                    userId={user.userId}
                                    nickname={user.nickname}
                                    following={user.following}
                                    onChange={(result) => {
                                        list.updateItems((items) =>
                                            items.map((item) =>
                                                item.userId === user.userId ? { ...item, following: result.following } : item
                                            )
                                        );
                                        onFollowChange(result.following);
                                    }}
                                />
                            )}
                        </li>
                    ))}
                </ul>
                <LoadMore list={list} />
            </>
        );
    };

    return (
        <Modal title={title} onClose={onClose}>
            <div className="follow-list-body">{renderBody()}</div>
            <div className="modal-buttons">
                <button type="button" className="modal-secondary-button follow-list-close" onClick={onClose}>
                    닫기
                </button>
            </div>
        </Modal>
    );
};

export default FollowListModal;
