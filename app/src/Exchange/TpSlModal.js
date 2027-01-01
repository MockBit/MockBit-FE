import React, { useState } from 'react';
import Modal from '../Modal/Modal';
import { CURRENCY_CODE, EMPTY, formatPrice, formatWin, profitClass, withSign } from '../format';
import NumberInput from './NumberInput';
import { SIDE_LABELS, unrealizedProfit, validateTpSl } from './tradingMath';

const toInput = (price) => (price === null ? '' : String(price));

// market 종목 포지션의 익절·손절가 설정 창. 두 값을 통째로 덮어쓰며, 비워 두면 해제된다.
// 입력값은 콤마 없는 숫자 문자열로 다룬다.
// onSubmit({ takeProfitPrice, stopLossPrice })은 성공 여부(boolean)를 돌려준다.
const TpSlModal = ({ market, position, onSubmit, onClose, onInvalid }) => {
    const [takeProfit, setTakeProfit] = useState(toInput(position.takeProfitPrice));
    const [stopLoss, setStopLoss] = useState(toInput(position.stopLossPrice));
    const [submitting, setSubmitting] = useState(false);

    const isLong = position.side === 'LONG';
    const quantity = Number(position.quantity);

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
                    <NumberInput
                        id={id}
                        placeholder="설정 안 함"
                        maxDecimals={market.priceDecimals}
                        value={value}
                        onChange={onChange}
                    />
                    <span className="field-unit">{CURRENCY_CODE}</span>
                    <button type="button" className="field-action" onClick={() => onChange('')} disabled={value === ''}>
                        해제
                    </button>
                </div>
                <p className="field-hint">
                    {hint}
                    {profit !== null && (
                        <>
                            {' · 예상 손익 '}
                            <span className={profitClass(profit)}>{withSign(profit, formatWin(profit))}</span>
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
                        <dd>{formatPrice(position.avgEntryPrice, market)}</dd>
                    </div>
                    <div>
                        <dt>현재가</dt>
                        <dd>{formatPrice(position.markPrice, market)}</dd>
                    </div>
                    <div>
                        <dt>청산가</dt>
                        <dd>
                            {position.liquidationPrice !== null ? formatPrice(position.liquidationPrice, market) : EMPTY}
                        </dd>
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
                    시세가 설정한 가격에 닿으면 포지션 전량이 그 시세에 종료됩니다. 비워 두고 저장하면 해제됩니다.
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
