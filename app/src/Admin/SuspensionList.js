import React, { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import LoadMore from '../Community/LoadMore';
import { errorText } from '../Community/errorText';
import usePagedList from '../Community/usePagedList';
import { useToast } from '../Toast/ToastContext';
import { fetchSuspensions, liftSuspension } from '../api/admin';
import { AdminUser, Chip } from './AdminParts';
import { SUSPENSION_STATUSES, SUSPENSION_TYPE_LABELS, pickStatus, suspensionPeriod, suspensionState } from './adminLabels';

const suspensionKey = (suspension) => suspension.id;

// 받아 둔 목록에서 같은 사용자의 정지만 고른다. 탈퇴한 사용자(user가 null)는 누구인지 알 수 없어 비운다.
const sameUserSuspensions = (items, suspension) =>
    suspension.user ? items.filter((item) => item.user && item.user.userId === suspension.user.userId) : [];

// 정지 한 건. 진행 중이면 해제할 수 있다 (한 번 더 확인한다). 해제되면 onLifted(바뀐 정지)로 알린다.
// others는 같은 사용자의 다른 정지들 (새 정지로 대체된 정지를 알아보는 데 쓴다).
const SuspensionRow = ({ suspension, others, onLifted }) => {
    const showToast = useToast();
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const state = suspensionState(suspension, others);

    const handleLift = async () => {
        if (busy) return;
        setBusy(true);
        try {
            const lifted = await liftSuspension(suspension.id);
            showToast('정지를 해제했습니다.', 'success');
            onLifted(lifted);
        } catch (error) {
            console.error('정지 해제 오류:', error);
            showToast(errorText(error), 'error');
            setBusy(false);
            setConfirming(false);
        }
    };

    return (
        <li className="suspension-row">
            <div className="suspension-row-head">
                <AdminUser user={suspension.user} size={32} />
                <Chip>{SUSPENSION_TYPE_LABELS[suspension.type] || suspension.type}</Chip>
                <Chip tone={state.tone}>{state.label}</Chip>
            </div>
            <dl className="admin-dl">
                <div>
                    <dt>기간</dt>
                    <dd>{suspensionPeriod(suspension)}</dd>
                </div>
                <div>
                    <dt>사유</dt>
                    <dd>{suspension.reason || <span className="admin-muted">적지 않음</span>}</dd>
                </div>
                <div>
                    <dt>처리</dt>
                    <dd>
                        {suspension.createdBy ? suspension.createdBy.nickname : '탈퇴한 관리자'}
                        {suspension.reportId !== null && suspension.reportId !== undefined && (
                            <>
                                {' · '}
                                <Link to={`/admin/reports/${suspension.reportId}`}>신고 #{suspension.reportId}</Link>
                            </>
                        )}
                    </dd>
                </div>
            </dl>
            {suspension.active && (
                <div className="suspension-row-actions">
                    {confirming ? (
                        <>
                            <span>이 정지를 지금 해제할까요?</span>
                            <button type="button" className="community-button primary small" disabled={busy} onClick={handleLift}>
                                해제 확인
                            </button>
                            <button type="button" className="community-button ghost small" onClick={() => setConfirming(false)}>
                                아니오
                            </button>
                        </>
                    ) : (
                        <button type="button" className="community-button ghost small" onClick={() => setConfirming(true)}>
                            정지 해제
                        </button>
                    )}
                </div>
            )}
        </li>
    );
};

// 정지 목록 (최신순). 상태는 주소의 ?status=로 고른다: 진행 중 / 전체.
const SuspensionList = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const status = pickStatus(SUSPENSION_STATUSES, searchParams.get('status'));

    const fetchPage = useCallback(
        async (cursor) => {
            const data = await fetchSuspensions({ status, cursor });
            return { items: data.suspensions, nextCursor: data.nextCursor };
        },
        [status]
    );
    const list = usePagedList(fetchPage, suspensionKey);

    // 해제한 정지는 "진행 중" 목록에서는 빼고, "전체" 목록에서는 바뀐 상태로 보여 준다.
    const handleLifted = (lifted) =>
        list.updateItems((items) =>
            status === 'ACTIVE'
                ? items.filter((item) => item.id !== lifted.id)
                : items.map((item) => (item.id === lifted.id ? lifted : item))
        );

    const renderList = () => {
        if (list.status === 'loading') return <div className="community-state">정지 목록을 불러오는 중입니다...</div>;
        if (list.status === 'error') {
            return (
                <div className="community-state" role="alert">
                    <p>{errorText(list.error)}</p>
                    <button type="button" className="community-button ghost" onClick={list.reload}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (list.items.length === 0) {
            return (
                <div className="community-state">
                    {status === 'ACTIVE' ? '정지 중인 사용자가 없습니다.' : '정지한 기록이 없습니다.'}
                </div>
            );
        }
        return (
            <>
                <ul className="admin-list">
                    {list.items.map((suspension) => (
                        <SuspensionRow
                            key={suspension.id}
                            suspension={suspension}
                            others={sameUserSuspensions(list.items, suspension)}
                            onLifted={handleLifted}
                        />
                    ))}
                </ul>
                <LoadMore list={list} />
            </>
        );
    };

    return (
        <>
            <div className="admin-filter">
                <div className="community-segment" role="group" aria-label="정지 상태">
                    {SUSPENSION_STATUSES.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={status === option.value}
                            className={status === option.value ? 'active' : ''}
                            onClick={() =>
                                setSearchParams(
                                    option === SUSPENSION_STATUSES[0]
                                        ? { tab: 'suspensions' }
                                        : { tab: 'suspensions', status: option.value }
                                )
                            }
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            </div>
            {renderList()}
        </>
    );
};

export default SuspensionList;
