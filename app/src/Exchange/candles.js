// 캔들 계산. 캔들의 timestamp는 그 구간의 시작 시각(ms)이다.

// unit은 분 단위 문자열('1', '30', '60', 일봉은 '1440').
const intervalMs = (unit) => Number(unit) * 60 * 1000;

// 주어진 시각이 속한 캔들의 시작 시각. 업비트 캔들은 UTC 기준으로 나뉜다 (일봉은 KST 09:00 시작).
export const candleStart = (timestamp, unit) => {
    const interval = intervalMs(unit);
    return Math.floor(timestamp / interval) * interval;
};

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
