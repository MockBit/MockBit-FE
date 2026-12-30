import React, { useState } from 'react';
import Modal from './Modal';
import { EMPTY, formatBtc, formatNumber, formatWon, profitClass, withSign } from '../format';
import { SIDE_LABELS, portionOfBtc, unrealizedProfit } from './tradingMath';

const CLOSE_PERCENTS = [25, 50, 75, 100];

// 포지션 청산(판매) 창. 시장가는 바로 체결되고, 지정가는 미체결 주문으로 등록된다.
// onSubmit({ type, price, btcAmount })은 성공 여부(boolean)를 돌려준다.
const ClosePositionModal = ({ position, initialType, onSubmit, onClose, onInvalid }) => {
    const [type, setType] = useState(initialType);
    const [price, setPrice] = useState('');
    const [btcAmount, setBtcAmount] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const isMarket = type === 'market';
    const sellable = Number(position.sellableBtc);
    const lockedBtc = Number(position.btcAmount) - sellable;
    const quantity = Number(btcAmount) > 0 ? Number(btcAmount) : null;
    const referencePrice = isMarket ? position.markPrice : Number(price) > 0 ? Number(price) : null;
    const expectedProfit =
        quantity && referencePrice && position.avgEntryPrice
            ? unrealizedProfit(position.side, position.avgEntryPrice, quantity, referencePrice)
            : null;

    const validate = () => {
        if (btcAmount === '' || !(Number(btcAmount) > 0)) return '청산할 수량을 입력해주세요.';
        if (Number(btcAmount) > sellable) return '청산 가능 수량을 초과했습니다.';
        if (!isMarket && !(Number(price) > 0)) return '청산 희망 가격을 입력해주세요.';
        return null;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const problem = validate();
        if (problem) {
            onInvalid(problem);
            return;
        }
        setSubmitting(true);
        const succeeded = await onSubmit({ type, price, btcAmount });
        setSubmitting(false);
        if (succeeded) onClose();
    };

    return (
        <Modal title={`${SIDE_LABELS[position.side]} 포지션 청산`} onClose={onClose}>
            <form onSubmit={handleSubmit} noValidate>
                <div className="segmented" role="group" aria-label="청산 유형">
                    <button type="button" className={isMarket ? 'active' : ''} aria-pressed={isMarket} onClick={() => setType('market')}>
                        시장가
                    </button>
                    <button type="button" className={!isMarket ? 'active' : ''} aria-pressed={!isMarket} onClick={() => setType('limit')}>
                        지정가
                    </button>
                </div>

                <dl className="order-summary">
                    <div>
                        <dt>청산 가능</dt>
                        <dd>{formatBtc(position.sellableBtc)} BTC</dd>
                    </div>
                    {lockedBtc > 0 && (
                        <div>
                            <dt>미체결 청산 주문에 묶인 수량</dt>
                            <dd>{formatBtc(lockedBtc)} BTC</dd>
                        </div>
                    )}
                    <div>
                        <dt>진입가 / 현재가</dt>
                        <dd>
                            {formatNumber(position.avgEntryPrice)} / {formatNumber(position.markPrice)}
                        </dd>
                    </div>
                </dl>

                {!isMarket && (
                    <div className="field">
                        <label htmlFor="close-price">청산 희망 가격</label>
                        <div className="field-input">
                            <input
                                id="close-price"
                                type="number"
                                inputMode="numeric"
                                placeholder="지정가 입력"
                                value={price}
                                onChange={(e) => setPrice(e.target.value)}
                            />
                            <span className="field-unit">KRW</span>
                        </div>
                    </div>
                )}

                <div className="field">
                    <label htmlFor="close-amount">청산 수량</label>
                    <div className="field-input">
                        <input
                            id="close-amount"
                            type="number"
                            inputMode="decimal"
                            placeholder="청산할 BTC 수량"
                            value={btcAmount}
                            onChange={(e) => setBtcAmount(e.target.value)}
                        />
                        <span className="field-unit">BTC</span>
                    </div>
                    <div className="percent-buttons" role="group" aria-label="청산 가능 수량 대비 비율">
                        {CLOSE_PERCENTS.map((percent) => (
                            <button
                                key={percent}
                                type="button"
                                onClick={() => setBtcAmount(portionOfBtc(position.sellableBtc, percent))}
                                disabled={!(sellable > 0)}
                            >
                                {percent}%
                            </button>
                        ))}
                    </div>
                </div>

                <dl className="order-summary">
                    <div>
                        <dt>예상 실현 손익</dt>
                        <dd className={expectedProfit !== null ? profitClass(expectedProfit) : ''}>
                            {expectedProfit !== null ? withSign(expectedProfit, formatWon(expectedProfit)) : EMPTY}
                        </dd>
                    </div>
                </dl>

                <div className="modal-buttons">
                    <button type="submit" className="modal-primary-button" disabled={submitting}>
                        {isMarket ? '시장가 청산' : '지정가 청산 주문'}
                    </button>
                    <button type="button" className="modal-secondary-button" onClick={onClose}>
                        닫기
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export default ClosePositionModal;
