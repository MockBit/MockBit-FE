import React, { useState } from 'react';
import Modal from './Modal';
import { EMPTY, formatNumber, formatWon, profitClass, withSign } from '../format';
import { SIDE_LABELS, unrealizedProfit, validateTpSl } from './tradingMath';

const toInput = (price) => (price === null ? '' : String(price));

// 익절·손절가 설정 창. 두 값을 통째로 덮어쓰며, 비워 두면 해제된다.
// onSubmit({ takeProfitPrice, stopLossPrice })은 성공 여부(boolean)를 돌려준다.
const TpSlModal = ({ position, onSubmit, onClose, onInvalid }) => {
    const [takeProfit, setTakeProfit] = useState(toInput(position.takeProfitPrice));
    const [stopLoss, setStopLoss] = useState(toInput(position.stopLossPrice));
    const [submitting, setSubmitting] = useState(false);

    const isLong = position.side === 'LONG';
    const quantity = Number(position.btcAmount);

    // 그 가격에 전량이 닫혔을 때의 손익
    const profitAt = (value) =>
        Number(value) > 0 && position.avgEntryPrice
            ? unrealizedProfit(position.side, position.avgEntryPrice, quantity, Number(value))
            : null;

    const handleSubmit = async (event) => {
        event.preventDefault();
        const problem = validateTpSl({
            side: position.side,
            takeProfit,
            stopLoss,
            currentPrice: position.markPrice,
            liquidationPrice: position.liquidationPrice,
        });
        if (problem) {
            onInvalid(problem);
            return;
        }
        setSubmitting(true);
        const succeeded = await onSubmit({
            takeProfitPrice: takeProfit === '' ? null : takeProfit,
            stopLossPrice: stopLoss === '' ? null : stopLoss,
        });
        setSubmitting(false);
        if (succeeded) onClose();
    };

    const renderField = ({ id, label, value, onChange, hint }) => {
        const profit = profitAt(value);
        return (
            <div className="field">
                <label htmlFor={id}>{label}</label>
                <div className="field-input">
                    <input
                        id={id}
                        type="number"
                        inputMode="numeric"
                        placeholder="설정 안 함"
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                    />
                    <span className="field-unit">KRW</span>
                    <button type="button" className="field-action" onClick={() => onChange('')} disabled={value === ''}>
                        해제
                    </button>
                </div>
                <p className="field-hint">
                    {hint}
                    {profit !== null && (
                        <>
                            {' · 예상 손익 '}
                            <span className={profitClass(profit)}>{withSign(profit, formatWon(profit))}</span>
                        </>
                    )}
                </p>
            </div>
        );
    };

    return (
        <Modal title={`${SIDE_LABELS[position.side]} 포지션 익절 · 손절`} onClose={onClose}>
            <form onSubmit={handleSubmit} noValidate>
                <dl className="order-summary">
                    <div>
                        <dt>진입가</dt>
                        <dd>{formatNumber(position.avgEntryPrice)}</dd>
                    </div>
                    <div>
                        <dt>현재가</dt>
                        <dd>{formatNumber(position.markPrice)}</dd>
                    </div>
                    <div>
                        <dt>청산가</dt>
                        <dd>{position.liquidationPrice !== null ? formatNumber(position.liquidationPrice) : EMPTY}</dd>
                    </div>
                </dl>

                {renderField({
                    id: 'take-profit-price',
                    label: '익절가',
                    value: takeProfit,
                    onChange: setTakeProfit,
                    hint: isLong ? '현재가보다 높은 가격' : '현재가보다 낮은 가격',
                })}
                {renderField({
                    id: 'stop-loss-price',
                    label: '손절가',
                    value: stopLoss,
                    onChange: setStopLoss,
                    hint: isLong ? '청산가보다 높고 현재가보다 낮은 가격' : '현재가보다 높고 청산가보다 낮은 가격',
                })}

                <p className="field-hint">
                    시세가 설정한 가격에 닿으면 포지션 전량이 그 시세에 청산됩니다. 비워 두고 저장하면 해제됩니다.
                </p>

                <div className="modal-buttons">
                    <button type="submit" className="modal-primary-button" disabled={submitting}>
                        저장
                    </button>
                    <button type="button" className="modal-secondary-button" onClick={onClose}>
                        닫기
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export default TpSlModal;
