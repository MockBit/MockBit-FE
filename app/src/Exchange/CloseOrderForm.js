import React, { useEffect, useRef, useState } from 'react';
import {
    CURRENCY_CODE,
    EMPTY,
    formatNumber,
    formatPrice,
    formatQuantityWithUnit,
    formatWin,
    profitClass,
    withSign,
} from '../format';
import NumberInput from './NumberInput';
import { SIDE_LABELS, portionOfQuantity, unrealizedProfit } from './tradingMath';

const CLOSE_PERCENTS = [25, 50, 75, 100];
const TYPE_LABELS = { limit: '지정가', market: '시장가' };

// 주문 패널의 "종료" 탭: market 종목의 보유 포지션을 종료한다.
// 시장가는 바로 체결되고, 지정가는 미체결 주문으로 등록된다. 가격·수량 입력값은 콤마 없는 숫자 문자열로 다룬다.
// position은 계좌 조회 값에 실시간 값(markPrice)을 합친 것이고, 포지션이 없으면 null이다.
// active는 이 탭이 지금 보이는지다.
// pickedPrice({ price, target, seq })가 바뀌고 target이 'close'이면 그 가격을 종료 가격에 넣는다 (호가창에서 고른 가격).
// closeRequest({ type, seq })가 바뀌면 그 종류를 고르고 수량을 종료 가능 수량 전체로 채운다 (포지션 카드의 종료 버튼).
// onSubmit({ type, price, quantity })은 성공 여부(boolean)를 돌려준다.
const CloseOrderForm = ({
    market,
    isLoggedIn,
    position,
    active,
    pickedPrice,
    closeRequest,
    onSubmit,
    onRequireLogin,
    onInvalid,
}) => {
    const [type, setType] = useState('limit');
    const [price, setPrice] = useState('');
    const [quantity, setQuantity] = useState('');
    const [submitting, setSubmitting] = useState(false);
    // 가격 칸의 값이 현재가로 자동으로 채운 것인지. 직접 입력하거나 호가에서 고른 값은 덮어쓰지 않는다.
    const autoPrice = useRef(true);

    const hasPosition = position !== null;
    const markPrice = hasPosition ? position.markPrice : null;
    const hasMarkPrice = Boolean(markPrice);
    const isMarket = type === 'market';

    // 아래 효과들이 "그 순간의 값"을 읽을 수 있게 남겨 둔다.
    const latest = useRef({});
    latest.current = { position, markPrice, price };

    // 지정가 가격 칸이 비어 있거나 자동으로 채운 값이면 현재가로 채운다:
    // 종료 탭을 열 때, 지정가로 바꿀 때, 포지션이나 시세를 처음 받았을 때.
    useEffect(() => {
        if (!active || !hasPosition || !hasMarkPrice || type !== 'limit') return;
        if (latest.current.price === '' || autoPrice.current) {
            autoPrice.current = true;
            setPrice(String(latest.current.markPrice));
        }
    }, [active, hasPosition, hasMarkPrice, type]);

    useEffect(() => {
        if (!pickedPrice || pickedPrice.target !== 'close') return;
        autoPrice.current = false;
        setType('limit');
        setPrice(String(pickedPrice.price));
    }, [pickedPrice]);

    useEffect(() => {
        if (!closeRequest) return;
        const current = latest.current.position;
        if (!current) return;
        setType(closeRequest.type);
        setQuantity(Number(current.sellableQuantity) > 0 ? String(current.sellableQuantity) : '');
        if (closeRequest.type === 'limit') {
            autoPrice.current = true;
            setPrice(latest.current.markPrice ? String(latest.current.markPrice) : '');
        }
    }, [closeRequest]);

    // 포지션이 전부 닫히면 입력하던 값을 비운다. 다음 포지션에 남아 있으면 안 된다.
    useEffect(() => {
        if (hasPosition) return;
        autoPrice.current = true;
        setPrice('');
        setQuantity('');
    }, [hasPosition]);

    const changePrice = (value) => {
        autoPrice.current = false;
        setPrice(value);
    };

    const sellable = hasPosition ? Number(position.sellableQuantity) : 0;
    const lockedQuantity = hasPosition ? Number(position.quantity) - sellable : 0;
    const closingQuantity = Number(quantity) > 0 ? Number(quantity) : null;
    // 예상 손익의 기준 가격: 지정가는 입력한 가격, 시장가는 현재가.
    const referencePrice = isMarket ? markPrice : Number(price) > 0 ? Number(price) : null;
    const expectedProfit =
        hasPosition && closingQuantity && referencePrice && position.avgEntryPrice
            ? unrealizedProfit(position.side, position.avgEntryPrice, closingQuantity, referencePrice)
            : null;

    const validate = () => {
        if (!closingQuantity) return '종료할 수량을 입력해주세요.';
        if (closingQuantity > sellable) return '종료 가능 수량을 초과했습니다.';
        if (!isMarket && !(Number(price) > 0)) return '종료 희망 가격을 입력해주세요.';
        return null;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!isLoggedIn) {
            onRequireLogin();
            return;
        }
        if (!hasPosition) return;
        const problem = validate();
        if (problem) {
            onInvalid(problem);
            return;
        }
        setSubmitting(true);
        const succeeded = await onSubmit({ type, price, quantity });
        setSubmitting(false);
        if (succeeded) setQuantity('');
    };

    const renderBody = () => {
        if (!isLoggedIn) return <p className="order-empty">로그인 후 포지션을 종료할 수 있습니다.</p>;
        if (!hasPosition) return <p className="order-empty">종료할 포지션이 없습니다.</p>;

        return (
            <>
                <dl className="close-position">
                    <div>
                        <dt>보유 포지션</dt>
                        <dd>
                            <span className={`side-badge ${position.side === 'LONG' ? 'long' : 'short'}`}>
                                {SIDE_LABELS[position.side]} {formatNumber(position.leverage, 2)}x
                            </span>
                            {formatQuantityWithUnit(position.quantity, market)}
                        </dd>
                    </div>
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
                </dl>

                <div className="segmented" role="group" aria-label="종료 유형">
                    <button
                        type="button"
                        className={!isMarket ? 'active' : ''}
                        aria-pressed={!isMarket}
                        onClick={() => setType('limit')}
                    >
                        지정가
                    </button>
                    <button
                        type="button"
                        className={isMarket ? 'active' : ''}
                        aria-pressed={isMarket}
                        onClick={() => setType('market')}
                    >
                        시장가
                    </button>
                </div>

                <div className="field">
                    <label htmlFor="close-price">종료 가격</label>
                    {isMarket ? (
                        <div className="field-static">시장가로 즉시 체결</div>
                    ) : (
                        <div className="field-input">
                            <NumberInput
                                id="close-price"
                                placeholder={`종료할 ${market.symbol} 가격`}
                                maxDecimals={market.priceDecimals}
                                value={price}
                                onChange={changePrice}
                            />
                            <span className="field-unit">{CURRENCY_CODE}</span>
                            <button
                                type="button"
                                className="field-action"
                                onClick={() => hasMarkPrice && changePrice(String(markPrice))}
                                disabled={!hasMarkPrice}
                            >
                                현재가
                            </button>
                        </div>
                    )}
                </div>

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
                        <dt>진입가 / 현재가</dt>
                        <dd>
                            {formatPrice(position.avgEntryPrice, market)} / {formatPrice(markPrice, market)}
                        </dd>
                    </div>
                    <div>
                        <dt>예상 실현 손익</dt>
                        <dd className={expectedProfit !== null ? profitClass(expectedProfit) : ''}>
                            {expectedProfit !== null ? withSign(expectedProfit, formatWin(expectedProfit)) : EMPTY}
                        </dd>
                    </div>
                </dl>
            </>
        );
    };

    const submitLabel = () => {
        if (!isLoggedIn) return '로그인하고 거래하기';
        if (!hasPosition) return '포지션 종료';
        return `${SIDE_LABELS[position.side]} ${TYPE_LABELS[type]} 종료`;
    };

    return (
        <form className="order-panel" onSubmit={handleSubmit} noValidate>
            {renderBody()}
            <button type="submit" className="order-submit close" disabled={isLoggedIn && (!hasPosition || submitting)}>
                {submitLabel()}
            </button>
        </form>
    );
};

export default CloseOrderForm;
