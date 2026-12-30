import React, { useState } from 'react';
import { request } from '../api/client';

const formatWon = (value) => `${Number(value).toLocaleString()}원`;

// 광고 보고 예수금 충전. 실제 광고는 아직 붙지 않았고, 버튼을 누르면 바로 충전을 요청한다.
// info는 GET /api/accounts/recharge 응답({ amount, dailyLimit, remainingCount })이다.
const RechargeModal = ({ info, onClose, onRecharged, onFailed }) => {
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState(null);
    const exhausted = info.remainingCount <= 0;

    const handleRecharge = async () => {
        setSubmitting(true);
        setResult(null);
        try {
            const data = await request('/api/accounts/recharge', {
                method: 'POST',
                errorMessage: '충전에 실패했습니다.',
            });
            onRecharged(data);
            setResult({ type: 'success', text: `${formatWon(data.rechargedAmount)}이 충전되었습니다.` });
        } catch (error) {
            console.error('충전 오류:', error);
            setResult({ type: 'error', text: error.message });
            onFailed();
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content" role="dialog" aria-modal="true" aria-label="광고 보고 충전">
                <h3>광고 보고 충전</h3>

                <div className="ad-placeholder">
                    <strong>광고 영역</strong>
                    <span>실제 광고는 추후 연동될 예정입니다.</span>
                </div>

                <p className="recharge-summary">
                    시청을 완료하면 예수금 {formatWon(info.amount)}이 충전됩니다.
                    <br />
                    오늘 남은 횟수: {info.remainingCount}/{info.dailyLimit}회 (매일 0시에 초기화)
                </p>

                {result && (
                    <p className={`recharge-result ${result.type}`} role="status">
                        {result.text}
                    </p>
                )}

                <div className="modal-buttons">
                    <button
                        className="modal-primary-button"
                        onClick={handleRecharge}
                        disabled={submitting || exhausted}
                    >
                        {exhausted ? '오늘 충전 횟수를 모두 사용했습니다' : '시청 완료하고 충전받기'}
                    </button>
                    <button className="modal-secondary-button" onClick={onClose}>
                        닫기
                    </button>
                </div>
            </div>
        </div>
    );
};

export default RechargeModal;
