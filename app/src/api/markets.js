import { request } from './client';

// 시세 조회 API (/api/markets/**). 로그인 없이 쓴다. 실시간 시세는 Exchange/marketSocket.js가 받는다.

// 캔들 단위 값. 분봉은 분 단위 숫자 문자열이고('1', '3', '5', '10', '15', '30', '60', '240'),
// 일봉은 '1440', 주봉은 'week', 월봉은 'month'다.
export const DAY_UNIT = '1440';
export const WEEK_UNIT = 'week';
export const MONTH_UNIT = 'month';
// 한 번에 가져오는 캔들 수 (서버가 주는 최대치).
export const CANDLE_PAGE_SIZE = 200;

const isCandle = (item) =>
    item && ['timestamp', 'open', 'high', 'low', 'close'].every((field) => Number.isFinite(item[field]));

// symbol 종목(예: 'BTC')의 캔들을 오래된 순으로 가져온다. unit은 위의 캔들 단위 값이다.
// before(캔들 시작 시각, ms)를 주면 그 시각보다 앞에서 시작한 캔들만 온다.
// 돌려주는 값: { candles: [{ timestamp(캔들 시작 시각, ms), open, high, low, close, volume }], hasMore }
// hasMore는 더 이전 캔들이 있을 수 있는지다.
// 실패: 400 UNSUPPORTED_MARKET | INVALID_CANDLE_REQUEST, 503 MARKET_DATA_UNAVAILABLE(잠시 뒤 다시 시도하면 된다).
export const fetchCandles = async (symbol, unit, before) => {
    const params = new URLSearchParams({ unit, count: String(CANDLE_PAGE_SIZE) });
    if (before !== undefined) params.set('before', String(before));
    const data = await request(`/api/markets/${encodeURIComponent(symbol)}/candles?${params}`, {
        errorMessage: '차트 데이터를 불러오지 못했습니다.',
    });

    const candles = (data && Array.isArray(data.candles) ? data.candles : []).filter(isCandle).map((item) => ({
        timestamp: item.timestamp,
        open: item.open,
        high: item.high,
        low: item.low,
        close: item.close,
        volume: Number.isFinite(item.volume) ? item.volume : 0,
    }));
    return {
        candles,
        hasMore: data && typeof data.hasMore === 'boolean' ? data.hasMore : candles.length === CANDLE_PAGE_SIZE,
    };
};

// 잠시 뒤 다시 시도해 볼 만한 실패인지: 서버에 닿지 못했거나, 서버가 거래소에서 받아오지 못한 경우.
export const isRetryableMarketError = (error) => !error.status || error.status >= 500 || error.status === 429;
