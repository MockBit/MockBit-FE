import { UPBIT_REST_URL, UPBIT_WS_URL } from '../config';

// 일봉을 뜻하는 단위 값. 그 외에는 분 단위 숫자 문자열이다.
export const DAY_UNIT = '1440';
// 한 번에 가져오는 캔들 수. 이보다 적게 오면 더 이전 데이터가 없다는 뜻이다.
export const CANDLE_PAGE_SIZE = 200;

// timestamp는 캔들 시작 시각으로 둔다. 응답의 timestamp 필드는 마지막 체결 시각이라 쓰지 않는다.
const toCandle = (item) => ({
    timestamp: Date.parse(`${item.candle_date_time_utc}Z`),
    open: item.opening_price,
    close: item.trade_price,
    high: item.high_price,
    low: item.low_price,
    volume: item.candle_acc_trade_volume,
});

// 업비트 to 파라미터 형식: yyyy-MM-dd'T'HH:mm:ss'Z' (UTC)
const toUpbitTime = (timestamp) => new Date(timestamp).toISOString().replace(/\.\d{3}Z$/, 'Z');

// code(업비트 마켓 코드, 예: "KRW-BTC")의 캔들을 오래된 순으로 돌려준다.
// before(캔들 시작 시각)를 주면 그 캔들보다 이전 구간을 가져온다.
export const fetchCandles = async (code, unit, before) => {
    const endpoint = unit === DAY_UNIT ? 'candles/days' : `candles/minutes/${unit}`;
    let url = `${UPBIT_REST_URL}/${endpoint}?market=${code}&count=${CANDLE_PAGE_SIZE}`;
    if (before !== undefined) {
        url += `&to=${encodeURIComponent(toUpbitTime(before))}`;
    }

    const response = await fetch(url);
    if (!response.ok) throw new Error(`캔들 조회 실패 (${response.status})`);
    const data = await response.json();
    return data.map(toCandle).reverse();
};

const RECONNECT_MAX_DELAY_MS = 30000;

// 업비트 웹소켓에서 code 종목의 type('ticker' | 'trade' | 'orderbook') 메시지를 구독한다. 메시지는 Blob으로 온다.
// 연결이 끊기면 간격을 늘려 가며 다시 연결한다. 돌려준 객체의 close()로 구독을 끝낸다.
export const subscribeUpbit = (type, code, onMessage) => {
    let ws = null;
    let closed = false;
    let retryTimer = null;
    let attempt = 0;

    const connect = () => {
        ws = new WebSocket(UPBIT_WS_URL);

        ws.onopen = () => {
            attempt = 0;
            ws.send(JSON.stringify([{ ticket: 'test' }, { type, codes: [code] }]));
        };

        ws.onmessage = (event) => {
            const reader = new FileReader();
            reader.onload = () => {
                if (closed) return;
                try {
                    onMessage(JSON.parse(reader.result.toString()));
                } catch (error) {
                    console.error('데이터 파싱 오류:', error);
                }
            };
            reader.readAsText(event.data);
        };

        ws.onerror = (error) => console.error('WebSocket 오류:', error);

        ws.onclose = () => {
            if (closed) return;
            const delay = Math.min(1000 * 2 ** attempt, RECONNECT_MAX_DELAY_MS);
            attempt += 1;
            retryTimer = setTimeout(connect, delay);
        };
    };

    connect();

    return {
        close: () => {
            closed = true;
            clearTimeout(retryTimer);
            ws.close();
        },
    };
};
