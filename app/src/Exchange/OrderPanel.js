import React, { useEffect, useRef, useState } from 'react';
import { CURRENCY_CODE, EMPTY, formatQuantityWithUnit, formatWin } from '../format';
import CloseOrderForm from './CloseOrderForm';
import NumberInput from './NumberInput';
import {
    SIDE_LABELS,
    estimateLiquidationPrice,
    estimateQuantity,
    isWholeAmount,
    validateTpSl,
} from './tradingMath';

const LEVERAGE_PRESETS = [1, 5, 10, 25, 50, 100];
const BALANCE_PERCENTS = [25, 50, 75, 100];

// 주문 패널 맨 위의 탭
const MODES = [
    { key: 'entry', label: '진입' },
    { key: 'close', label: '종료' },
];

// 주문 패널의 "진입" 탭: market 종목의 진입 주문. 주문 금액은 증거금이고, 포지션 규모는 증거금 × 레버리지다.
// 가격·금액 입력값은 콤마 없는 숫자 문자열로 다룬다.
// pickedPrice({ price, target, seq })가 바뀌고 target이 'entry'이면 그 가격을 지정가 주문 가격으로 넣는다
// (호가창에서 고른 가격).
// onSubmit({ side, type, price, amount, leverage, takeProfit, stopLoss })은 성공 여부(boolean)를 돌려준다.
const EntryOrderForm = ({
    market,
    isLoggedIn,
    balance,
    currentPrice,
    config,
    hasPosition,
    rechargeInfo,
    pickedPrice,
    onOpenRecharge,
    onSubmit,
    onRequireLogin,
    onInvalid,
}) => {
    const [side, setSide] = useState('LONG');
    const [type, setType] = useState('limit');
    const [price, setPrice] = useState('');
    const [amount, setAmount] = useState('');
    const [leverage, setLeverage] = useState(10);
    const [takeProfit, setTakeProfit] = useState('');
    const [stopLoss, setStopLoss] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const prefilled = useRef(false);

    const maxLeverage = config.maxLeverage;
    const presets = LEVERAGE_PRESETS.filter((value) => value < maxLeverage).concat(maxLeverage);
    const isMarket = type === 'market';

    // 예상값의 기준 가격: 지정가는 입력한 가격, 시장가는 현재가.
    const referencePrice = isMarket ? currentPrice : Number(price) > 0 ? Number(price) : null;
    const margin = isWholeAmount(amount) ? Number(amount) : null;
    const quantity = estimateQuantity(margin, leverage, referencePrice);
    const liquidationPrice = estimateLiquidationPrice(side, referencePrice, leverage, config.maintenanceMarginRate);
    const availableBalance = balance !== null ? Math.floor(Number(balance)) : null;
    const canRecharge = rechargeInfo !== null && rechargeInfo.remainingCount > 0;

    // 처음 시세를 받았을 때 지정가 가격 칸이 비어 있으면 현재가로 채운다.
    useEffect(() => {
        if (prefilled.current || !currentPrice) return;
        prefilled.current = true;
        if (type === 'limit') setPrice((prev) => (prev === '' ? String(currentPrice) : prev));
    }, [currentPrice, type]);

    useEffect(() => {
        if (!pickedPrice || pickedPrice.target !== 'entry') return;
        setType('limit');
        setPrice(String(pickedPrice.price));
    }, [pickedPrice]);

    // 지정가 탭으로 바꿨을 때도 가격 칸이 비어 있으면 현재가로 채운다.
    const selectType = (next) => {
        setType(next);
        if (next === 'limit' && price === '' && currentPrice) setPrice(String(currentPrice));
    };

    const changeLeverage = (value) => {
        // BE의 leverage는 정수라서 소수는 받지 않는다.
        const next = Number(value);
        if (Number.isInteger(next) && next >= 1 && next <= maxLeverage) setLeverage(next);
    };

    const validate = () => {
        if (amount === '') return '증거금을 입력해주세요.';
        if (!isWholeAmount(amount)) return '증거금은 소수점 없이 숫자만 입력해주세요.';
        if (config.minOrderPrice && Number(amount) < config.minOrderPrice) {
            return `최소 주문 금액은 ${formatWin(config.minOrderPrice)}입니다.`;
        }
        if (availableBalance !== null && Number(amount) > availableBalance) return '주문 가능 금액을 초과했습니다.';
        if (!isMarket && !(Number(price) > 0)) return '주문 가격을 입력해주세요.';
        if (!currentPrice) return '시세를 불러오는 중입니다. 잠시 후 다시 시도해주세요.';
        if (isMarket) {
            return validateTpSl({
                side,
                takeProfit,
                stopLoss,
                currentPrice,
                // 이미 포지션이 있으면 평단가가 섞여 청산가가 달라지므로 청산가 비교는 BE에 맡긴다.
                liquidationPrice: hasPosition ? null : liquidationPrice,
            });
        }
        return null;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!isLoggedIn) {
            onRequireLogin();
            return;
        }
        const problem = validate();
        if (problem) {
            onInvalid(problem);
            return;
        }

        setSubmitting(true);
        const succeeded = await onSubmit({
            side,
            type,
            price,
            amount,
            leverage,
            takeProfit: isMarket && takeProfit !== '' ? takeProfit : null,
            stopLoss: isMarket && stopLoss !== '' ? stopLoss : null,
        });
        setSubmitting(false);
        if (succeeded) {
            setAmount('');
            setTakeProfit('');
            setStopLoss('');
        }
    };

    return (
        <form className="order-panel" onSubmit={handleSubmit} noValidate>
            <div className="order-balance">
                <div>
                    <span className="order-balance-label">주문 가능</span>
                    <strong className="order-balance-value">
                        {availableBalance !== null ? formatWin(availableBalance) : EMPTY}
                    </strong>
                </div>
                {isLoggedIn && (
                    <button type="button" className="recharge-button" onClick={onOpenRecharge} disabled={!canRecharge}>
                        광고 보고 충전
                        {rechargeInfo && (
                            <span className="recharge-count">
                                오늘 {rechargeInfo.remainingCount}/{rechargeInfo.dailyLimit}회 남음
                            </span>
                        )}
                    </button>
                )}
            </div>

            <div className="side-selector" role="group" aria-label="포지션 방향">
                <button
                    type="button"
                    className={`side-long ${side === 'LONG' ? 'active' : ''}`}
                    aria-pressed={side === 'LONG'}
                    onClick={() => setSide('LONG')}
                >
                    롱
                </button>
                <button
                    type="button"
                    className={`side-short ${side === 'SHORT' ? 'active' : ''}`}
                    aria-pressed={side === 'SHORT'}
                    onClick={() => setSide('SHORT')}
                >
                    숏
                </button>
            </div>

            <div className="segmented" role="group" aria-label="주문 유형">
                <button
                    type="button"
                    className={!isMarket ? 'active' : ''}
                    aria-pressed={!isMarket}
                    onClick={() => selectType('limit')}
                >
                    지정가
                </button>
                <button
                    type="button"
                    className={isMarket ? 'active' : ''}
                    aria-pressed={isMarket}
                    onClick={() => selectType('market')}
                >
                    시장가
                </button>
            </div>

            <div className="field">
                <label htmlFor="order-price">주문 가격</label>
                {isMarket ? (
                    <div className="field-static">시장가로 즉시 체결</div>
                ) : (
                    <div className="field-input">
                        <NumberInput
                            id="order-price"
                            placeholder={`진입할 ${market.symbol} 가격`}
                            maxDecimals={market.priceDecimals}
                            value={price}
                            onChange={setPrice}
                        />
                        <span className="field-unit">{CURRENCY_CODE}</span>
                        <button
                            type="button"
                            className="field-action"
                            onClick={() => currentPrice && setPrice(String(currentPrice))}
                            disabled={!currentPrice}
                        >
                            현재가
                        </button>
                    </div>
                )}
            </div>

            <div className="field">
                <label htmlFor="order-amount">증거금</label>
                <div className="field-input">
                    <NumberInput id="order-amount" placeholder="주문에 넣을 금액" value={amount} onChange={setAmount} />
                    <span className="field-unit">{CURRENCY_CODE}</span>
                </div>
                <div className="percent-buttons" role="group" aria-label="주문 가능 금액 대비 비율">
                    {BALANCE_PERCENTS.map((percent) => (
                        <button
                            key={percent}
                            type="button"
                            onClick={() => setAmount(String(Math.floor((availableBalance * percent) / 100)))}
                            disabled={!availableBalance}
                        >
                            {percent}%
                        </button>
                    ))}
                </div>
            </div>

            <div className="field">
                <div className="leverage-header">
                    <label htmlFor="order-leverage">레버리지</label>
                    <div className="leverage-value">
                        <input
                            id="order-leverage"
                            type="number"
                            className="leverage-input"
                            value={leverage}
                            onChange={(e) => changeLeverage(e.target.value)}
                            min="1"
                            max={maxLeverage}
                            step="1"
                        />
                        <span>x</span>
                    </div>
                </div>
                <input
                    type="range"
                    className="leverage-range"
                    aria-label="레버리지 슬라이더"
                    min="1"
                    max={maxLeverage}
                    value={leverage}
                    onChange={(e) => changeLeverage(e.target.value)}
                />
                <div className="percent-buttons" role="group" aria-label="레버리지 프리셋">
                    {presets.map((value) => (
                        <button
                            key={value}
                            type="button"
                            className={leverage === value ? 'active' : ''}
                            onClick={() => setLeverage(value)}
                        >
                            {value}x
                        </button>
                    ))}
                </div>
            </div>

            <div className="field">
                <span className="field-title">익절 · 손절 (선택)</span>
                {isMarket ? (
                    <div className="tp-sl-inputs">
                        <div className="field-input">
                            <NumberInput
                                aria-label="익절가"
                                placeholder="익절가"
                                maxDecimals={market.priceDecimals}
                                value={takeProfit}
                                onChange={setTakeProfit}
                            />
                            <span className="field-unit">{CURRENCY_CODE}</span>
                        </div>
                        <div className="field-input">
                            <NumberInput
                                aria-label="손절가"
                                placeholder="손절가"
                                maxDecimals={market.priceDecimals}
                                value={stopLoss}
                                onChange={setStopLoss}
                            />
                            <span className="field-unit">{CURRENCY_CODE}</span>
                        </div>
                    </div>
                ) : (
                    <p className="field-hint">지정가 주문은 체결된 뒤 포지션 탭에서 익절·손절가를 설정할 수 있습니다.</p>
                )}
            </div>

            <dl className="order-summary">
                <div>
                    <dt>예상 수량</dt>
                    <dd>{quantity !== null ? formatQuantityWithUnit(quantity, market) : EMPTY}</dd>
                </div>
                <div>
                    <dt>포지션 규모</dt>
                    <dd>{margin ? formatWin(margin * leverage) : EMPTY}</dd>
                </div>
                <div>
                    <dt title="이 주문만 체결됐을 때의 값입니다. 이미 포지션이 있으면 평단가에 따라 달라집니다.">예상 청산가</dt>
                    <dd>{liquidationPrice !== null ? formatWin(liquidationPrice, market.priceDecimals) : EMPTY}</dd>
                </div>
                <div>
                    <dt>필요 증거금</dt>
                    <dd>{margin ? formatWin(margin) : EMPTY}</dd>
                </div>
            </dl>

            <button
                type="submit"
                className={`order-submit ${side === 'LONG' ? 'long' : 'short'}`}
                disabled={submitting}
            >
                {isLoggedIn
                    ? `${SIDE_LABELS[side]} ${isMarket ? '시장가' : '지정가'} 진입`
                    : '로그인하고 거래하기'}
            </button>
        </form>
    );
};

// market 종목의 주문 패널. 맨 위 탭으로 진입 주문과 포지션 종료를 오간다 (mode: 'entry' | 'close').
// 탭을 바꿔도 입력하던 값이 남도록 두 폼을 모두 그려 두고, 고른 탭의 폼만 보여 준다.
// position은 보유 포지션(계좌 조회 값에 실시간 값을 합친 것)이고 없으면 null이다.
// pickedPrice({ price, target, seq })는 호가창에서 고른 가격이며 target 탭의 가격 칸에만 들어간다.
// closeRequest({ type, seq })는 포지션 카드의 종료 버튼을 눌렀다는 신호다.
const OrderPanel = ({
    market,
    isLoggedIn,
    balance,
    currentPrice,
    config,
    position,
    rechargeInfo,
    pickedPrice,
    mode,
    closeRequest,
    onModeChange,
    onOpenRecharge,
    onSubmitEntry,
    onSubmitClose,
    onRequireLogin,
    onInvalid,
}) => {
    const boxRef = useRef(null);
    const closeTabRef = useRef(null);

    // 포지션 카드의 종료 버튼은 주문 패널 밖(좁은 화면에서는 그 아래)에 있다.
    // 눌렀을 때 종료 탭이 화면 밖이면 보이는 곳까지 옮기고, 키보드로 이어서 쓸 수 있게 초점도 탭으로 옮긴다.
    useEffect(() => {
        if (!closeRequest) return;
        closeTabRef.current.focus({ preventScroll: true });
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        boxRef.current.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    }, [closeRequest]);

    return (
        <div className="order-box" ref={boxRef}>
            <div className="order-mode-tabs" role="tablist" aria-label="주문 종류">
                {MODES.map((item) => (
                    <button
                        key={item.key}
                        ref={item.key === 'close' ? closeTabRef : null}
                        type="button"
                        role="tab"
                        id={`order-tab-${item.key}`}
                        aria-selected={mode === item.key}
                        aria-controls={`order-tabpanel-${item.key}`}
                        className={`order-mode-tab ${mode === item.key ? 'active' : ''}`}
                        onClick={() => onModeChange(item.key)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            <div role="tabpanel" id="order-tabpanel-entry" aria-labelledby="order-tab-entry" hidden={mode !== 'entry'}>
                <EntryOrderForm
                    market={market}
                    isLoggedIn={isLoggedIn}
                    balance={balance}
                    currentPrice={currentPrice}
                    config={config}
                    hasPosition={position !== null}
                    rechargeInfo={rechargeInfo}
                    pickedPrice={pickedPrice}
                    onOpenRecharge={onOpenRecharge}
                    onSubmit={onSubmitEntry}
                    onRequireLogin={onRequireLogin}
                    onInvalid={onInvalid}
                />
            </div>
            <div role="tabpanel" id="order-tabpanel-close" aria-labelledby="order-tab-close" hidden={mode !== 'close'}>
                <CloseOrderForm
                    market={market}
                    isLoggedIn={isLoggedIn}
                    position={position}
                    active={mode === 'close'}
                    pickedPrice={pickedPrice}
                    closeRequest={closeRequest}
                    onSubmit={onSubmitClose}
                    onRequireLogin={onRequireLogin}
                    onInvalid={onInvalid}
                />
            </div>
        </div>
    );
};

export default OrderPanel;
