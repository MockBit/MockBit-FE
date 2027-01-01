import React, { useState } from 'react';
import Modal from '../Modal/Modal';
import {
    CURRENCY_CODE,
    EMPTY,
    formatPrice,
    formatQuantityWithUnit,
    formatWin,
    profitClass,
    withSign,
} from '../format';
import NumberInput from './NumberInput';
import { SIDE_LABELS, portionOfQuantity, unrealizedProfit } from './tradingMath';

const CLOSE_PERCENTS = [25, 50, 75, 100];

// market 종목의 포지션 종료 창. 시장가는 바로 체결되고, 지정가는 미체결 주문으로 등록된다.
// 가격·수량 입력값은 콤마 없는 숫자 문자열로 다룬다.
// onSubmit({ type, price, quantity })은 성공 여부(boolean)를 돌려준다.
const ClosePositionModal = ({ market, position, initialType, onSubmit, onClose, onInvalid }) => {
    // 지정가 가격 칸은 창을 열거나 지정가 탭으로 바꿀 때 비어 있으면 현재가로 채운다.
    const currentPriceText = position.markPrice ? String(position.markPrice) : '';
    const [type, setType] = useState(initialType);
    const [price, setPrice] = useState(initialType === 'limit' ? currentPriceText : '');
    const [quantity, setQuantity] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const isMarket = type === 'market';
    const sellable = Number(position.sellableQuantity);
    const lockedQuantity = Number(position.quantity) - sellable;
    const closingQuantity = Number(quantity) > 0 ? Number(quantity) : null;
    const referencePrice = isMarket ? position.markPrice : Number(price) > 0 ? Number(price) : null;
    const expectedProfit =
        closingQuantity && referencePrice && position.avgEntryPrice
            ? unrealizedProfit(position.side, position.avgEntryPrice, closingQuantity, referencePrice)
            : null;

    const selectType = (next) => {
        setType(next);
        if (next === 'limit' && price === '') setPrice(currentPriceText);
    };

    const validate = () => {
        if (!closingQuantity) return '종료할 수량을 입력해주세요.';
        if (closingQuantity > sellable) return '종료 가능 수량을 초과했습니다.';
        if (!isMarket && !(Number(price) > 0)) return '종료 희망 가격을 입력해주세요.';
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
        const succeeded = await onSubmit({ type, price, quantity });
        setSubmitting(false);
        if (succeeded) onClose();
    };

    return (
        <Modal title={`${SIDE_LABELS[position.side]} 포지션 종료`} onClose={onClose}>
            <form onSubmit={handleSubmit} noValidate>
                <div className="segmented" role="group" aria-label="종료 유형">
                    <button
                        type="button"
                        className={isMarket ? 'active' : ''}
                        aria-pressed={isMarket}
                        onClick={() => selectType('market')}
                    >
                        시장가
                    </button>
                    <button
                        type="button"
                        className={!isMarket ? 'active' : ''}
                        aria-pressed={!isMarket}
                        onClick={() => selectType('limit')}
                    >
                        지정가
                    </button>
                </div>

                <dl className="order-summary">
                    <div>
                        <dt>종료 가능</dt>
                        <dd>{formatQuantityWithUnit(position.sellableQuantity, market)}</dd>
                    </div>
                    {lockedQuantity > 0 && (
                        <div>
                            <dt>미체결 종료 주문에 묶인 수량</dt>
                            <dd>{formatQuantityWithUnit(lockedQuantity, market)}</dd>
                        </div>
                    )}
                    <div>
                        <dt>진입가 / 현재가</dt>
                        <dd>
                            {formatPrice(position.avgEntryPrice, market)} / {formatPrice(position.markPrice, market)}
                        </dd>
                    </div>
                </dl>

                {!isMarket && (
                    <div className="field">
                        <label htmlFor="close-price">종료 희망 가격</label>
                        <div className="field-input">
                            <NumberInput
                                id="close-price"
                                placeholder="지정가 입력"
                                maxDecimals={market.priceDecimals}
                                value={price}
                                onChange={setPrice}
                            />
                            <span className="field-unit">{CURRENCY_CODE}</span>
                        </div>
                    </div>
                )}

                <div className="field">
                    <label htmlFor="close-quantity">종료 수량</label>
                    <div className="field-input">
                        <NumberInput
                            id="close-quantity"
                            placeholder={`종료할 ${market.symbol} 수량`}
                            maxDecimals={market.quantityDecimals}
                            value={quantity}
                            onChange={setQuantity}
                        />
                        <span className="field-unit">{market.symbol}</span>
                    </div>
                    <div className="percent-buttons" role="group" aria-label="종료 가능 수량 대비 비율">
                        {CLOSE_PERCENTS.map((percent) => (
                            <button
                                key={percent}
                                type="button"
                                onClick={() =>
                                    setQuantity(
                                        portionOfQuantity(position.sellableQuantity, percent, market.quantityDecimals)
                                    )
                                }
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
                            {expectedProfit !== null ? withSign(expectedProfit, formatWin(expectedProfit)) : EMPTY}
                        </dd>
                    </div>
                </dl>

                <div className="modal-buttons">
                    <button type="submit" className="modal-primary-button" disabled={submitting}>
                        {isMarket ? '시장가 종료' : '지정가 종료 주문'}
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
