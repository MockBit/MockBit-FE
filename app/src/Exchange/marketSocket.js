import { WS_BASE_URL } from '../config';

// MockBit 서버의 시세 웹소켓 (/ws/market). 로그인 없이 쓴다.
// 화면 전체가 연결 하나를 같이 쓰고, 그 위에 종목·채널별 구독을 얹는다.
//   보내는 메시지: { action: 'subscribe' | 'unsubscribe', symbol, channels: [...] }, { action: 'ping' }
//   받는 메시지(type으로 구분):
//     ticker    { symbol, price, changeRate, changePrice, open, high, low, prevClose, tradeVolume24h, tradeValue24h, timestamp }
//     orderbook { symbol, asks: [{ price, size }], bids: [{ price, size }], totalAskSize, totalBidSize, timestamp }
//               asks·bids 모두 현재가에 가까운 단계부터다.
//     trade     { symbol, price, volume, side: 'BUY' | 'SELL', timestamp(체결 시각, ms) }
//     subscribed, pong (무시), error { errorCode, message } (연결은 유지된다)
//   ticker와 orderbook은 구독 직후 최신 값이 한 번 오고, trade는 구독한 뒤의 체결만 온다.

const RECONNECT_MAX_DELAY_MS = 30000;
// 구독이 하나도 없어도 이만큼은 연결을 둔다 (화면을 옮길 때 끊었다가 바로 다시 잇지 않도록).
const IDLE_CLOSE_DELAY_MS = 3000;
// 이만큼 아무 메시지도 없으면 ping을 보내 보고, 그 뒤로도 조용하면 끊긴 것으로 보고 다시 연결한다.
const QUIET_PING_MS = 20000;
const QUIET_RECONNECT_MS = 45000;
const WATCH_INTERVAL_MS = 10000;
// 같은 구독에 나중에 붙은 쪽에도 바로 보여 줄 수 있게 마지막 값을 기억해 두는 채널.
// trade는 다시 보내면 같은 체결이 두 번 더해지므로 넣지 않는다.
const REPLAY_CHANNELS = ['ticker', 'orderbook'];

// 'BTC:ticker' → 그 구독의 메시지를 받는 함수들
const listeners = new Map();
// 'BTC:ticker' → 마지막으로 받은 메시지
const lastMessages = new Map();
// 끊겼던 연결이 다시 이어졌을 때 부를 함수들
const reconnectListeners = new Set();
let socket = null;
// 지금 쓰는 연결이 한 번이라도 이어진 적이 있는지 (그 뒤에 다시 이어지면 "재연결"이다)
let openedBefore = false;
let attempt = 0;
let retryTimer = null;
let idleTimer = null;
let watchTimer = null;
let lastMessageAt = 0;

const keyOf = (symbol, channel) => `${symbol}:${channel}`;

const send = (message) => {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
};

// 지금 걸려 있는 구독을 종목별로 묶어 모두 보낸다 (연결되거나 다시 연결된 직후).
const sendAllSubscriptions = () => {
    const channelsBySymbol = new Map();
    listeners.forEach((_, key) => {
        const [symbol, channel] = key.split(':');
        channelsBySymbol.set(symbol, [...(channelsBySymbol.get(symbol) || []), channel]);
    });
    channelsBySymbol.forEach((channels, symbol) => send({ action: 'subscribe', symbol, channels }));
};

const handleMessage = (event) => {
    lastMessageAt = Date.now();
    if (typeof event.data !== 'string') return;
    let message;
    try {
        message = JSON.parse(event.data);
    } catch (error) {
        console.error('시세 메시지 파싱 오류:', error);
        return;
    }
    if (!message || typeof message !== 'object') return;
    if (message.type === 'error') {
        console.error('시세 구독 오류:', message.errorCode, message.message);
        return;
    }

    const key = keyOf(message.symbol, message.type);
    const targets = listeners.get(key);
    // 구독 확인(subscribed), pong, 이미 해지한 구독의 메시지는 받을 곳이 없다.
    if (!targets) return;
    if (REPLAY_CHANNELS.includes(message.type)) lastMessages.set(key, message);
    // 받는 쪽이 도중에 구독을 끝내도 괜찮도록 사본을 돈다.
    [...targets].forEach((listener) => {
        try {
            listener(message);
        } catch (error) {
            console.error('시세 처리 오류:', error);
        }
    });
};

const stopWatching = () => {
    clearInterval(watchTimer);
    watchTimer = null;
};

// 연결이 조용히 죽은 경우(닫힘 알림 없이 메시지만 끊김)를 알아챈다.
const startWatching = () => {
    stopWatching();
    lastMessageAt = Date.now();
    watchTimer = setInterval(() => {
        if (!socket || socket.readyState !== WebSocket.OPEN) return;
        const quiet = Date.now() - lastMessageAt;
        if (quiet >= QUIET_RECONNECT_MS) {
            // 죽은 연결은 닫힘 알림이 늦게 올 수 있으니 기다리지 않고 바로 새로 연다.
            const dead = socket;
            socket = null;
            dead.close();
            connect();
        } else if (quiet >= QUIET_PING_MS) {
            send({ action: 'ping' });
        }
    }, WATCH_INTERVAL_MS);
};

const connect = () => {
    clearTimeout(retryTimer);
    retryTimer = null;
    stopWatching();
    const current = new WebSocket(`${WS_BASE_URL}/ws/market`);
    socket = current;

    current.onopen = () => {
        attempt = 0;
        sendAllSubscriptions();
        startWatching();
        // 끊겨 있던 동안의 메시지는 오지 않으므로, 그 사이를 메워야 하는 쪽(차트)에 알린다.
        if (openedBefore) {
            [...reconnectListeners].forEach((listener) => {
                try {
                    listener();
                } catch (error) {
                    console.error('시세 재연결 처리 오류:', error);
                }
            });
        }
        openedBefore = true;
    };
    current.onmessage = handleMessage;
    current.onerror = (error) => console.error('시세 웹소켓 오류:', error);
    current.onclose = () => {
        // 일부러 닫고 새로 연 뒤에 도착한 예전 연결의 알림은 무시한다.
        if (socket !== current) return;
        socket = null;
        stopWatching();
        // 구독이 남아 있으면 간격을 늘려 가며 다시 연결한다. 다시 연결되면 구독을 다시 보낸다.
        if (listeners.size === 0) return;
        const delay = Math.min(1000 * 2 ** attempt, RECONNECT_MAX_DELAY_MS);
        attempt += 1;
        retryTimer = setTimeout(connect, delay);
    };
};

const ensureConnected = () => {
    clearTimeout(idleTimer);
    idleTimer = null;
    if (!socket && retryTimer === null) connect();
};

const closeIfIdle = () => {
    idleTimer = null;
    if (listeners.size > 0) return;
    clearTimeout(retryTimer);
    retryTimer = null;
    attempt = 0;
    openedBefore = false;
    stopWatching();
    lastMessages.clear();
    if (socket) {
        const current = socket;
        socket = null;
        current.close();
    }
};

// symbol 종목의 channel('ticker' | 'trade' | 'orderbook') 메시지를 구독한다.
// 돌려준 객체의 close()로 구독을 끝낸다. 연결이 끊기면 알아서 다시 연결하고 구독도 다시 건다.
export const subscribeMarket = (symbol, channel, onMessage) => {
    const key = keyOf(symbol, channel);
    let active = true;
    // 같은 함수를 두 번 넘겨도 구독이 따로 끝나도록 감싼다.
    const listener = (message) => {
        if (active) onMessage(message);
    };

    const existing = listeners.get(key);
    if (existing) {
        existing.add(listener);
        // 서버는 처음 구독할 때만 최신 값을 보내므로, 나중에 붙은 쪽에는 기억해 둔 값을 건넨다.
        const last = lastMessages.get(key);
        if (last) setTimeout(() => listener(last), 0);
    } else {
        listeners.set(key, new Set([listener]));
        send({ action: 'subscribe', symbol, channels: [channel] });
    }
    ensureConnected();

    return {
        close: () => {
            if (!active) return;
            active = false;
            const targets = listeners.get(key);
            if (!targets) return;
            targets.delete(listener);
            if (targets.size > 0) return;
            listeners.delete(key);
            lastMessages.delete(key);
            send({ action: 'unsubscribe', symbol, channels: [channel] });
            if (listeners.size === 0 && idleTimer === null) idleTimer = setTimeout(closeIfIdle, IDLE_CLOSE_DELAY_MS);
        },
    };
};

// 끊겼던 시세 연결이 다시 이어질 때마다 listener를 부른다 (처음 연결될 때는 부르지 않는다).
// 돌려준 함수를 부르면 더 이상 알리지 않는다.
export const onMarketReconnect = (listener) => {
    reconnectListeners.add(listener);
    return () => reconnectListeners.delete(listener);
};
