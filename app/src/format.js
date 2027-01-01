// 화면 표시용 숫자·시각 형식. 값이 없으면 "-"를 돌려준다.
export const EMPTY = '-';

export const hasValue = (value) => value !== null && value !== undefined && value !== '';

const toNumber = (value) => {
    if (!hasValue(value)) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
};

export const formatNumber = (value, maximumFractionDigits = 0) => {
    const number = toNumber(value);
    return number === null ? EMPTY : number.toLocaleString('ko-KR', { maximumFractionDigits });
};

// 모의 화폐 단위. 실제 화폐로 오해받지 않도록 따로 이름을 붙였다.
export const CURRENCY_NAME = '윈';
export const CURRENCY_CODE = 'WIN';

export const formatWin = (value, maximumFractionDigits = 0) => {
    const text = formatNumber(value, maximumFractionDigits);
    return text === EMPTY ? EMPTY : `${text} ${CURRENCY_NAME}`;
};

// 가격과 수량은 종목마다 정해진 소수 자릿수로 보여 준다. market은 markets.js의 종목 객체다.
export const formatPrice = (value, market) => formatNumber(value, market.priceDecimals);

export const formatQuantity = (value, market) => {
    const number = toNumber(value);
    return number === null ? EMPTY : number.toFixed(market.quantityDecimals);
};

export const formatQuantityWithUnit = (value, market) => {
    const text = formatQuantity(value, market);
    return text === EMPTY ? EMPTY : `${text} ${market.symbol}`;
};

export const formatPercent = (value, digits = 2) => {
    const number = toNumber(value);
    return number === null ? EMPTY : `${number.toFixed(digits)}%`;
};

// 손익 표시 규칙: 0 이상이면 "+"를 붙이고 수익 색, 음수면 손실 색.
export const withSign = (value, text) => (text === EMPTY ? EMPTY : (Number(value) >= 0 ? '+' : '') + text);
export const profitClass = (value) => (Number(value) >= 0 ? 'text-profit' : 'text-loss');

const dateTimeFormat = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});

// 한국 시간 "2026.12.30 09:15:10" 꼴.
export const formatDateTime = (value) => {
    const date = new Date(value);
    if (!hasValue(value) || Number.isNaN(date.getTime())) return EMPTY;
    const parts = {};
    dateTimeFormat.formatToParts(date).forEach(({ type, value: text }) => {
        parts[type] = text;
    });
    return `${parts.year}.${parts.month}.${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
};
