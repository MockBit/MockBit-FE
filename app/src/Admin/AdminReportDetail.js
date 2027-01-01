import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { errorText } from '../Community/errorText';
import { formatFullTime } from '../Community/timeFormat';
import Modal from '../Modal/Modal';
import { useToast } from '../Toast/ToastContext';
import { fetchAdminReport, resolveReport } from '../api/admin';
import { AdminGateView, AdminUser, Chip, REPORT_STATUS_TONES } from './AdminParts';
import {
    DECISION_LABELS,
    REPORT_STATUS_LABELS,
    SUSPENSION_TYPE_LABELS,
    TARGET_TYPE_LABELS,
    suspensionPeriod,
    suspensionState,
} from './adminLabels';
import useAdminGate from './useAdminGate';
import '../Community/Community.css';
import './Admin.css';

// 서버 규칙
const DAYS_MIN = 1;
const DAYS_MAX = 365;
const REASON_MAX_LENGTH = 200;
const NOTE_MAX_LENGTH = 300;
// 일시 정지 기간으로 자주 쓰는 값(일). 다른 값은 직접 적는다.
const DAY_PRESETS = [1, 3, 7, 30];

const isSuspendDecision = (decision) => decision === 'SUSPEND_TEMPORARY' || decision === 'SUSPEND_PERMANENT';

// 실행 전 확인 창에 보여 줄 글: 무엇을 하게 되는지.
const describeAction = ({ report, decision, days, deleteContent }) => {
    const contentName = TARGET_TYPE_LABELS[report.targetType];
    const nickname = report.targetUser ? report.targetUser.nickname : '대상 사용자';
    const alsoDelete = deleteContent ? ` 신고된 ${contentName}도 삭제합니다.` : '';
    switch (decision) {
        case 'DISMISS':
            return '이 신고를 기각합니다. 글·댓글과 사용자에게는 아무 조치도 하지 않습니다.';
        case 'DELETE_CONTENT':
            return `신고된 ${contentName}을 삭제합니다. 사용자는 정지하지 않습니다.`;
        case 'SUSPEND_TEMPORARY':
            return `${nickname}님의 커뮤니티 이용을 ${days}일 동안 정지합니다.${alsoDelete}`;
        case 'SUSPEND_PERMANENT':
            return `${nickname}님의 커뮤니티 이용을 영구 정지합니다.${alsoDelete}`;
        default:
            return '';
    }
};

// 대기 중인 신고에 조치를 고르고 실행한다. 실행 전에 한 번 더 확인한다. 처리된 신고를 onResolved로 알린다.
const ResolveForm = ({ report, onResolved }) => {
    const showToast = useToast();
    const [decision, setDecision] = useState('');
    const [daysText, setDaysText] = useState('7');
    const [deleteContent, setDeleteContent] = useState(false);
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const [confirming, setConfirming] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const hasContent = report.targetType !== 'USER';
    const contentName = TARGET_TYPE_LABELS[report.targetType];
    const noUser = !report.targetUser;
    // 고를 수 있는 조치. disabledText가 있으면 그 이유로 고를 수 없다.
    const options = [
        { value: 'DISMISS', hint: '조치하지 않고 신고를 닫습니다.' },
        hasContent && {
            value: 'DELETE_CONTENT',
            hint: `신고된 ${contentName}을 지우고, 사용자는 정지하지 않습니다.`,
            disabledText: report.targetExists ? '' : `${contentName}이 이미 삭제되었습니다.`,
        },
        {
            value: 'SUSPEND_TEMPORARY',
            hint: '정한 기간 동안 글·댓글 쓰기, 좋아요, 리포스트, 팔로우를 막습니다.',
            disabledText: noUser ? '탈퇴한 사용자입니다.' : '',
        },
        {
            value: 'SUSPEND_PERMANENT',
            hint: '해제할 때까지 커뮤니티 이용을 막습니다.',
            disabledText: noUser ? '탈퇴한 사용자입니다.' : '',
        },
    ].filter(Boolean);

    const suspending = isSuspendDecision(decision);
    const days = Number(daysText);
    const daysValid = Number.isInteger(days) && days >= DAYS_MIN && days <= DAYS_MAX;
    const canDeleteContent = suspending && hasContent && report.targetExists;

    const validate = () => {
        if (!decision) return '조치를 골라 주세요.';
        if (decision === 'SUSPEND_TEMPORARY' && !daysValid) return `정지 기간은 ${DAYS_MIN}~${DAYS_MAX}일로 적어 주세요.`;
        if (reason.trim().length > REASON_MAX_LENGTH) return `사유는 ${REASON_MAX_LENGTH}자까지 쓸 수 있습니다.`;
        if (note.trim().length > NOTE_MAX_LENGTH) return `메모는 ${NOTE_MAX_LENGTH}자까지 쓸 수 있습니다.`;
        return null;
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        const problem = validate();
        if (problem) {
            showToast(problem, 'warning');
            return;
        }
        setConfirming(true);
    };

    const execute = async () => {
        if (submitting) return;
        setSubmitting(true);
        try {
            const resolved = await resolveReport(report.id, {
                decision,
                ...(decision === 'SUSPEND_TEMPORARY' && { days }),
                ...(suspending && hasContent && { deleteContent: canDeleteContent && deleteContent }),
                ...(suspending && reason.trim() && { reason: reason.trim() }),
                ...(note.trim() && { note: note.trim() }),
            });
            showToast('신고를 처리했습니다.', 'success');
            onResolved(resolved);
        } catch (error) {
            console.error('신고 처리 오류:', error);
            showToast(errorText(error), 'error');
            setSubmitting(false);
            setConfirming(false);
            // 다른 관리자가 먼저 처리한 경우: 바뀐 내용을 다시 받는다.
            if (error.code === 'REPORT_ALREADY_HANDLED') onResolved(null);
        }
    };

    return (
        <form className="admin-form" onSubmit={handleSubmit} noValidate>
            <fieldset className="admin-options">
                <legend>조치</legend>
                {options.map((option) => (
                    <label
                        key={option.value}
                        className={`${decision === option.value ? 'is-selected' : ''} ${option.disabledText ? 'is-disabled' : ''}`}
                    >
                        <input
                            type="radio"
                            name="decision"
                            value={option.value}
                            checked={decision === option.value}
                            disabled={Boolean(option.disabledText)}
                            onChange={() => setDecision(option.value)}
                        />
                        <span>
                            <strong>{DECISION_LABELS[option.value]}</strong>
                            <small>{option.disabledText || option.hint}</small>
                        </span>
                    </label>
                ))}
            </fieldset>

            {decision === 'SUSPEND_TEMPORARY' && (
                <div className="admin-field">
                    <label htmlFor="suspend-days">정지 기간 (일)</label>
                    <div className="admin-days">
                        {DAY_PRESETS.map((preset) => (
                            <button
                                key={preset}
                                type="button"
                                className={`community-button small ${days === preset ? 'accent' : 'ghost'}`}
                                aria-pressed={days === preset}
                                onClick={() => setDaysText(String(preset))}
                            >
                                {preset}일
                            </button>
                        ))}
                        <input
                            id="suspend-days"
                            type="number"
                            inputMode="numeric"
                            min={DAYS_MIN}
                            max={DAYS_MAX}
                            value={daysText}
                            aria-describedby="suspend-days-hint"
                            onChange={(event) => setDaysText(event.target.value)}
                        />
                    </div>
                    <p id="suspend-days-hint" className={`admin-hint ${daysValid ? '' : 'error'}`}>
                        {DAYS_MIN}~{DAYS_MAX}일 사이로 직접 적을 수 있습니다.
                    </p>
                </div>
            )}

            {suspending && (
                <div className="admin-field">
                    <label htmlFor="suspend-reason">사용자에게 보일 사유 (선택)</label>
                    <textarea
                        id="suspend-reason"
                        rows={2}
                        value={reason}
                        placeholder="정지된 사용자의 커뮤니티 화면에 보입니다."
                        onChange={(event) => setReason(event.target.value)}
                    />
                    <span className={`composer-count ${reason.trim().length > REASON_MAX_LENGTH ? 'is-over' : ''}`}>
                        {reason.trim().length} / {REASON_MAX_LENGTH}
                    </span>
                </div>
            )}

            {suspending && hasContent && (
                <label className={`admin-check ${canDeleteContent ? '' : 'is-disabled'}`}>
                    <input
                        type="checkbox"
                        checked={canDeleteContent && deleteContent}
                        disabled={!canDeleteContent}
                        onChange={(event) => setDeleteContent(event.target.checked)}
                    />
                    신고된 {contentName}도 삭제{!report.targetExists && ' (이미 삭제됨)'}
                </label>
            )}

            <div className="admin-field">
                <label htmlFor="resolve-note">관리자 메모 (선택)</label>
                <textarea
                    id="resolve-note"
                    rows={2}
                    value={note}
                    placeholder="관리자끼리만 보는 기록입니다."
                    onChange={(event) => setNote(event.target.value)}
                />
                <span className={`composer-count ${note.trim().length > NOTE_MAX_LENGTH ? 'is-over' : ''}`}>
                    {note.trim().length} / {NOTE_MAX_LENGTH}
                </span>
            </div>

            <button type="submit" className="community-button primary" disabled={!decision}>
                조치 실행
            </button>

            {confirming && (
                <Modal title="조치를 실행할까요?" onClose={() => !submitting && setConfirming(false)}>
                    <p className="admin-confirm-text">
                        {describeAction({ report, decision, days, deleteContent: canDeleteContent && deleteContent })}
                    </p>
                    <p className="admin-hint">같은 대상에 대한 다른 대기 중 신고도 같은 결과로 함께 처리됩니다.</p>
                    <div className="modal-buttons">
                        <button
                            type="button"
                            className={decision === 'DISMISS' ? 'modal-primary-button' : 'modal-danger-button'}
                            disabled={submitting}
                            onClick={execute}
                        >
                            {submitting ? '처리하는 중...' : '실행'}
                        </button>
                        <button
                            type="button"
                            className="modal-secondary-button"
                            disabled={submitting}
                            onClick={() => setConfirming(false)}
                        >
                            취소
                        </button>
                    </div>
                </Modal>
            )}
        </form>
    );
};

// 신고 한 건: 신고 내용, 신고 대상, 대상 사용자와 정지 이력, 조치(대기 중) 또는 처리 결과.
const ReportDetail = ({ reportId }) => {
    // { status: 'loading' | 'ready' | 'error', report, error }
    const [state, setState] = useState({ status: 'loading', report: null, error: null });
    const [reloadCount, setReloadCount] = useState(0);

    useEffect(() => {
        let cancelled = false;
        // 처리한 뒤 다시 받을 때는 보던 화면을 그대로 두고 값만 바꾼다.
        setState((prev) => (prev.report ? prev : { status: 'loading', report: null, error: null }));
        fetchAdminReport(reportId)
            .then((report) => {
                if (!cancelled) setState({ status: 'ready', report, error: null });
            })
            .catch((error) => {
                console.error('신고 조회 오류:', error);
                if (!cancelled) setState((prev) => (prev.report ? prev : { status: 'error', report: null, error }));
            });
        return () => {
            cancelled = true;
        };
    }, [reportId, reloadCount]);

    if (state.status !== 'ready') {
        // 없는 신고이거나, 주소의 신고 번호가 숫자가 아닌 경우(REQUEST_NOT_READABLE)
        const notFound = state.error && ['REPORT_NOT_FOUND', 'REQUEST_NOT_READABLE'].includes(state.error.code);
        return (
            <div className="community-state" role={state.status === 'error' ? 'alert' : undefined}>
                {state.status === 'loading' ? (
                    <p>신고를 불러오는 중입니다...</p>
                ) : (
                    <>
                        <p>{notFound ? '신고를 찾을 수 없습니다.' : errorText(state.error)}</p>
                        {!notFound && (
                            <button
                                type="button"
                                className="community-button ghost"
                                onClick={() => setReloadCount((count) => count + 1)}
                            >
                                다시 시도
                            </button>
                        )}
                    </>
                )}
            </div>
        );
    }

    const { report } = state;
    const history = report.suspensionHistory || [];
    const current = report.targetUserSuspension;
    const contentName = TARGET_TYPE_LABELS[report.targetType] || report.targetType;

    // 처리 결과를 바로 보여 주고, 정지 상태와 이력이 바뀌었을 수 있으니 다시 받는다.
    const handleResolved = (resolved) => {
        if (resolved) {
            setState((prev) => ({ ...prev, report: { ...prev.report, ...resolved, suspensionHistory: prev.report.suspensionHistory } }));
        }
        setReloadCount((count) => count + 1);
    };

    return (
        <>
            <section className="admin-card" aria-labelledby="report-title">
                <div className="admin-card-head">
                    <h3 id="report-title">신고 #{report.id}</h3>
                    <Chip tone={REPORT_STATUS_TONES[report.status]}>{REPORT_STATUS_LABELS[report.status] || report.status}</Chip>
                </div>
                <dl className="admin-dl">
                    <div>
                        <dt>사유</dt>
                        <dd>{report.reasonLabel}</dd>
                    </div>
                    <div>
                        <dt>상세 내용</dt>
                        <dd className="admin-pre">{report.detail || <span className="admin-muted">적지 않음</span>}</dd>
                    </div>
                    <div>
                        <dt>신고 시각</dt>
                        <dd>{formatFullTime(report.createdAt)}</dd>
                    </div>
                    <div>
                        <dt>신고자</dt>
                        <dd>
                            <AdminUser user={report.reporter} />
                        </dd>
                    </div>
                </dl>
            </section>

            <section className="admin-card" aria-labelledby="target-title">
                <div className="admin-card-head">
                    <h3 id="target-title">신고 대상</h3>
                    <Chip>{contentName}</Chip>
                    {!report.targetExists && <Chip tone="muted">삭제됨</Chip>}
                </div>
                {report.targetType === 'USER' ? (
                    <p className="admin-text">사용자 자체를 신고했습니다. 아래 대상 사용자를 확인하세요.</p>
                ) : (
                    <>
                        <p className="admin-snapshot">{report.contentSnapshot}</p>
                        <p className="admin-hint">신고 당시의 내용입니다.</p>
                        {report.targetExists && report.postId !== null && report.postId !== undefined && (
                            <Link to={`/community/posts/${report.postId}`} className="admin-link">
                                {report.targetType === 'COMMENT' ? '댓글이 달린 글로 이동' : '글로 이동'}
                            </Link>
                        )}
                    </>
                )}
            </section>

            <section className="admin-card" aria-labelledby="user-title">
                <div className="admin-card-head">
                    <h3 id="user-title">대상 사용자</h3>
                </div>
                <dl className="admin-dl">
                    <div>
                        <dt>사용자</dt>
                        <dd>
                            <AdminUser user={report.targetUser} />
                        </dd>
                    </div>
                    <div>
                        <dt>받은 신고</dt>
                        <dd>{report.targetUserReportCount.toLocaleString()}건</dd>
                    </div>
                    <div>
                        <dt>현재 정지 상태</dt>
                        <dd>
                            {current ? (
                                <>
                                    <Chip tone="danger">{SUSPENSION_TYPE_LABELS[current.type] || current.type}</Chip>{' '}
                                    {suspensionPeriod(current)}
                                    {current.reason && <span className="admin-sub">사유: {current.reason}</span>}
                                </>
                            ) : (
                                '정지 아님'
                            )}
                        </dd>
                    </div>
                </dl>

                <h4 className="admin-subtitle">정지 이력</h4>
                {history.length === 0 ? (
                    <p className="admin-text admin-muted">정지된 적이 없습니다.</p>
                ) : (
                    <ul className="admin-history">
                        {history.map((item) => {
                            const itemState = suspensionState(item, history);
                            return (
                                <li key={item.id}>
                                    <span className="admin-history-head">
                                        <Chip>{SUSPENSION_TYPE_LABELS[item.type] || item.type}</Chip>
                                        <Chip tone={itemState.tone}>{itemState.label}</Chip>
                                        <span>{suspensionPeriod(item)}</span>
                                    </span>
                                    <span className="admin-sub">
                                        {item.reason ? `사유: ${item.reason}` : '사유를 적지 않음'}
                                        {item.createdBy && ` · 처리: ${item.createdBy.nickname}`}
                                        {item.liftedAt && ` · 해제: ${formatFullTime(item.liftedAt)}`}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {report.status === 'PENDING' ? (
                <section className="admin-card" aria-labelledby="resolve-title">
                    <div className="admin-card-head">
                        <h3 id="resolve-title">조치</h3>
                    </div>
                    <ResolveForm report={report} onResolved={handleResolved} />
                </section>
            ) : (
                <section className="admin-card" aria-labelledby="result-title">
                    <div className="admin-card-head">
                        <h3 id="result-title">처리 결과</h3>
                    </div>
                    <dl className="admin-dl">
                        <div>
                            <dt>조치</dt>
                            <dd>{DECISION_LABELS[report.decision] || report.decision || '-'}</dd>
                        </div>
                        <div>
                            <dt>처리 시각</dt>
                            <dd>{report.handledAt ? formatFullTime(report.handledAt) : '-'}</dd>
                        </div>
                        <div>
                            <dt>처리한 관리자</dt>
                            <dd>{report.handledBy ? report.handledBy.nickname : <span className="admin-muted">탈퇴한 관리자</span>}</dd>
                        </div>
                        <div>
                            <dt>관리자 메모</dt>
                            <dd className="admin-pre">{report.note || <span className="admin-muted">적지 않음</span>}</dd>
                        </div>
                    </dl>
                </section>
            )}
        </>
    );
};

// 신고 상세: /admin/reports/:reportId. 관리자만 볼 수 있다.
const AdminReportDetail = () => {
    const gate = useAdminGate();
    const { reportId } = useParams();

    return (
        <div className="admin-page">
            <Link to="/admin" className="community-back">
                <ArrowLeft size={16} /> 신고 목록
            </Link>
            <AdminGateView gate={gate}>
                {/* 다른 신고로 옮겨 가면 화면을 처음 상태로 다시 만든다. */}
                <ReportDetail key={reportId} reportId={reportId} />
            </AdminGateView>
        </div>
    );
};

export default AdminReportDetail;
