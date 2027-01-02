import { MONTH_UNIT, WEEK_UNIT } from '../api/markets';

// 캔들 계산. 캔들의 timestamp는 그 구간의 시작 시각(ms)이다.

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const WEEK_MS = 7 * DAY_MS;
// 1970-01-01(UTC)이 목요일이라, 첫 월요일 00:00 UTC는 그로부터 4일 뒤다.
const FIRST_MONDAY_MS = 4 * DAY_MS;

// 주어진 시각이 속한 캔들의 시작 시각. 캔들은 UTC 기준으로 나뉜다.
// unit은 분 단위 숫자 문자열('1', '30', '60', 일봉은 '1440')이거나 'week'(주봉), 'month'(월봉)다.
// 일봉은 00:00 UTC(한국 시간 09:00), 주봉은 월요일 00:00 UTC, 월봉은 매달 1일 00:00 UTC에 시작한다.
export const candleStart = (timestamp, unit) => {
    if (unit === MONTH_UNIT) {
        const date = new Date(timestamp);
        return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
    }
    if (unit === WEEK_UNIT) {
        return Math.floor((timestamp - FIRST_MONDAY_MS) / WEEK_MS) * WEEK_MS + FIRST_MONDAY_MS;
    }
    const interval = Number(unit) * MINUTE_MS;
    return Math.floor(timestamp / interval) * interval;
};

// 월봉 캔들의 시작 시각을 "2027-01"처럼 연-월로 적는다. 캔들이 UTC 기준으로 나뉘므로 UTC의 연-월이다.
export const monthLabel = (timestamp) => new Date(timestamp).toISOString().slice(0, 7);

// 체결 한 건({ timestamp, price, volume })을 반영한 캔들을 돌려준다.
// 마지막 캔들과 같은 구간이면 갱신한 사본, 다음 구간이면 새 캔들, 이전 구간의 체결이면 null.
export const mergeTrade = (lastCandle, trade, unit) => {
    const start = candleStart(trade.timestamp, unit);
    if (start < lastCandle.timestamp) return null;

    if (start > lastCandle.timestamp) {
        return {
            timestamp: start,
            open: trade.price,
            high: trade.price,
            low: trade.price,
            close: trade.price,
            volume: trade.volume,
        };
    }

    return {
        ...lastCandle,
        close: trade.price,
        high: Math.max(lastCandle.high, trade.price),
        low: Math.min(lastCandle.low, trade.price),
        volume: lastCandle.volume + trade.volume,
    };
};
