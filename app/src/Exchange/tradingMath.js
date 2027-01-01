// 주문·포지션 계산. 화면에 보여 주는 예상값이며 실제 체결 값은 BE가 정한다.

export const SIDE_LABELS = { LONG: '롱', SHORT: '숏' };

// 증거금 × 레버리지 ÷ 가격
export const estimateQuantity = (margin, leverage, price) =>
    margin > 0 && leverage >= 1 && price > 0 ? (margin * leverage) / price : null;

// BE와 같은 식: 롱 = 진입가 × (1 − 1/레버리지 + 유지증거금률), 숏 = 진입가 × (1 + 1/레버리지 − 유지증거금률)
export const estimateLiquidationPrice = (side, entryPrice, leverage, maintenanceMarginRate) => {
    if (!(entryPrice > 0) || !(leverage >= 1) || maintenanceMarginRate === null) return null;
    const price =
        side === 'LONG'
            ? entryPrice * (1 - 1 / leverage + maintenanceMarginRate)
            : entryPrice * (1 + 1 / leverage - maintenanceMarginRate);
    return price > 0 ? price : null;
};

export const unrealizedProfit = (side, avgEntryPrice, quantity, price) =>
    (price - avgEntryPrice) * quantity * (side === 'LONG' ? 1 : -1);

// 익절·손절가 검사. 문제가 있으면 안내 문구를, 없으면 null을 돌려준다.
// 규칙: 롱은 익절가 > 현재가, 청산가 < 손절가 < 현재가. 숏은 반대.
// 입력값은 빈 문자열/null이면 "설정 안 함"이다. currentPrice, liquidationPrice를 모르면 그 비교는 건너뛴다.
export const validateTpSl = ({ side, takeProfit, stopLoss, currentPrice, liquidationPrice }) => {
    const parse = (value) => (value === null || value === undefined || value === '' ? null : Number(value));
    const tp = parse(takeProfit);
    const sl = parse(stopLoss);

    if (tp !== null && !(tp > 0)) return '익절가를 올바르게 입력해주세요.';
    if (sl !== null && !(sl > 0)) return '손절가를 올바르게 입력해주세요.';

    if (side === 'LONG') {
        if (tp !== null && currentPrice && tp <= currentPrice) return '롱 포지션의 익절가는 현재가보다 높아야 합니다.';
        if (sl !== null && currentPrice && sl >= currentPrice) return '롱 포지션의 손절가는 현재가보다 낮아야 합니다.';
        if (sl !== null && liquidationPrice && sl <= liquidationPrice) return '손절가는 청산가보다 높아야 합니다.';
    } else {
        if (tp !== null && currentPrice && tp >= currentPrice) return '숏 포지션의 익절가는 현재가보다 낮아야 합니다.';
        if (sl !== null && currentPrice && sl <= currentPrice) return '숏 포지션의 손절가는 현재가보다 높아야 합니다.';
        if (sl !== null && liquidationPrice && sl >= liquidationPrice) return '손절가는 청산가보다 낮아야 합니다.';
    }
    return null;
};

// 수량 문자열의 percent%를 종목의 소수 자릿수(decimals)에서 내림한 문자열.
// 100%는 반올림 없이 원래 문자열을 그대로 쓴다.
export const portionOfQuantity = (quantity, percent, decimals) => {
    if (percent >= 100) return String(quantity);
    const scale = 10 ** decimals;
    const units = Math.round(Number(quantity) * scale);
    return (Math.floor((units * percent) / 100) / scale).toFixed(decimals);
};

const greatestCommonDivisor = (a, b) => {
    let [x, y] = [a, b];
    while (y !== 0) [x, y] = [y, x % y];
    return x;
};

// 호가에 나온 가격들에서 가격 단위를 구한다: 이웃한 가격 차이들의 최대공약수 (BTC라면 1,000).
// 소수 가격도 다루도록 종목의 소수 자릿수(decimals)만큼 키운 정수로 계산한다. 가격이 둘 미만이면 null.
export const priceStepOf = (prices, decimals) => {
    const scale = 10 ** decimals;
    let step = 0;
    for (let index = 1; index < prices.length; index += 1) {
        const gap = Math.abs(Math.round(prices[index] * scale) - Math.round(prices[index - 1] * scale));
        step = greatestCommonDivisor(step, gap);
    }
    return step > 0 ? step / scale : null;
};

// 가격을 가격 단위(step)의 배수로 반올림한다. step을 모르면 종목의 소수 자릿수로만 반올림한다.
export const snapPrice = (price, step, decimals) => {
    const scale = 10 ** decimals;
    const stepUnits = step ? Math.round(step * scale) : 1;
    return (Math.round((price * scale) / stepUnits) * stepUnits) / scale;
};

// BE는 주문 금액을 정수 문자열로만 받는다.
export const isWholeAmount = (value) => /^\d+$/.test(value);
