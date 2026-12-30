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

export const formatWon = (value) => {
    const text = formatNumber(value);
    return text === EMPTY ? EMPTY : `${text} 원`;
};

// BE는 BTC 수량을 소수 8자리까지 다룬다.
export const formatBtc = (value) => {
    const number = toNumber(value);
    return number === null ? EMPTY : number.toFixed(8);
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
