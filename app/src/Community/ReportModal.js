import React, { useEffect, useState } from 'react';
import Modal from '../Modal/Modal';
import { useToast } from '../Toast/ToastContext';
import { createReport, fetchReportReasons } from '../api/community';
import { errorText } from './errorText';
import './Community.css';

// 서버 규칙: 상세 내용은 300자 이하 (선택).
const DETAIL_MAX_LENGTH = 300;

const TITLES = { POST: '글 신고', COMMENT: '댓글 신고', USER: '사용자 신고' };

// 다시 신고해도 달라지지 않는 거절. 안내하고 창을 닫는다.
const FINAL_ERRORS = ['ALREADY_REPORTED', 'CANNOT_REPORT_SELF', 'REPORT_TARGET_NOT_FOUND'];

// 사유 목록은 바뀌지 않으므로 한 번 받으면 다시 쓴다.
let cachedReasons = null;

// 신고 창: 사유를 고르고 상세 내용을 적어 보낸다.
// target은 { type: 'POST' | 'COMMENT' | 'USER', id, summary(무엇을 신고하는지 보여 줄 글) }.
const ReportModal = ({ target, onClose }) => {
    const showToast = useToast();
    // { status: 'loading' | 'ready' | 'error', items, error }
    const [reasons, setReasons] = useState(
        cachedReasons ? { status: 'ready', items: cachedReasons, error: null } : { status: 'loading', items: [], error: null }
    );
    const [retryCount, setRetryCount] = useState(0);
    const [reason, setReason] = useState('');
    const [detail, setDetail] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (cachedReasons) return undefined;
        let cancelled = false;
        setReasons({ status: 'loading', items: [], error: null });
        fetchReportReasons()
            .then((items) => {
                if (items.length > 0) cachedReasons = items;
                if (!cancelled) setReasons({ status: 'ready', items, error: null });
            })
            .catch((error) => {
                console.error('신고 사유 조회 오류:', error);
                if (!cancelled) setReasons({ status: 'error', items: [], error });
            });
        return () => {
            cancelled = true;
        };
    }, [retryCount]);

    const detailLength = detail.trim().length;
    const tooLong = detailLength > DETAIL_MAX_LENGTH;
    const canSubmit = reason !== '' && !tooLong && !submitting;

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!canSubmit) return;
        setSubmitting(true);
        try {
            await createReport({ targetType: target.type, targetId: target.id, reason, detail: detail.trim() });
            showToast('신고가 접수되었습니다. 관리자가 확인한 뒤 조치합니다.', 'success');
            onClose();
        } catch (error) {
            console.error('신고 오류:', error);
            showToast(errorText(error), 'error');
            if (FINAL_ERRORS.includes(error.code)) {
                onClose();
                return;
            }
            setSubmitting(false);
        }
    };

    const renderReasons = () => {
        if (reasons.status === 'loading') return <p className="report-state">신고 사유를 불러오는 중입니다...</p>;
        if (reasons.status === 'error' || reasons.items.length === 0) {
            return (
                <div className="report-state" role="alert">
                    <p>{reasons.error ? errorText(reasons.error) : '신고 사유를 불러오지 못했습니다.'}</p>
                    <button
                        type="button"
                        className="community-button ghost small"
                        onClick={() => setRetryCount((count) => count + 1)}
                    >
                        다시 시도
                    </button>
                </div>
            );
        }
        return (
            <fieldset className="report-reasons">
                <legend>신고 사유</legend>
                {reasons.items.map((item) => (
                    <label key={item.code} className={reason === item.code ? 'is-selected' : ''}>
                        <input
                            type="radio"
                            name="report-reason"
                            value={item.code}
                            checked={reason === item.code}
                            onChange={() => setReason(item.code)}
                        />
                        {item.label}
                    </label>
                ))}
            </fieldset>
        );
    };

    return (
        <Modal title={TITLES[target.type] || '신고'} onClose={onClose}>
            <form className="report-form" onSubmit={handleSubmit} noValidate>
                {target.summary && <p className="report-target">{target.summary}</p>}
                {renderReasons()}
                <div className="report-detail">
                    <label htmlFor="report-detail">상세 내용 (선택)</label>
                    <textarea
                        id="report-detail"
                        rows={3}
                        value={detail}
                        placeholder="관리자가 확인할 때 도움이 될 내용을 적어 주세요."
                        onChange={(event) => setDetail(event.target.value)}
                    />
                    <span className={`composer-count ${tooLong ? 'is-over' : ''}`} aria-live="polite">
                        {detailLength.toLocaleString()} / {DETAIL_MAX_LENGTH}
                    </span>
                </div>
                <div className="modal-buttons">
                    <button type="submit" className="modal-danger-button" disabled={!canSubmit}>
                        {submitting ? '보내는 중...' : '신고하기'}
                    </button>
                    <button type="button" className="modal-secondary-button" onClick={onClose}>
                        취소
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export default ReportModal;
