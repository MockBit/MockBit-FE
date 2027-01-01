import { request } from './client';
import { toMarket } from '../markets';

// BE 거래 API. 요청 본문과 응답의 필드 이름은 이 파일에서만 다룬다.
// 화면은 종목을 symbol, 수량을 quantity로 쓴다.

const toNumberOrNull = (value) => {
    if (value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
};

// "LONG" | "SHORT"만 방향으로 본다. 포지션이 없을 때의 "NONE"은 null.
const toSide = (value) => {
    const side = typeof value === 'string' ? value.toUpperCase() : null;
    return side === 'LONG' || side === 'SHORT' ? side : null;
};

// 포지션이 없으면 BE가 0이나 null을 준다. 그런 값은 null로 본다.
const toPositivePrice = (value) => {
    const price = toNumberOrNull(value);
    return price !== null && price > 0 ? price : null;
};

// GET /api/trading/config (로그인 없이 조회 가능).
// markets와 defaultSymbol은 BE가 주지 않으면 null이고, 그때는 화면의 기본값을 쓴다.
export const fetchTradingConfig = async () => {
    const data = await request('/api/trading/config', { errorMessage: '거래 설정 조회 실패' });
    const hasMarkets = Array.isArray(data.markets) && data.markets.length > 0;
    return {
        tradingConfig: {
            maintenanceMarginRate: Number(data.maintenanceMarginRate),
            maxLeverage: Number(data.maxLeverage),
            minOrderPrice: Number(data.minOrderPrice),
            liquidationWarningRatio: Number(data.liquidationWarningRatio),
        },
        markets: hasMarkets ? data.markets.map(toMarket) : null,
        defaultSymbol: data.defaultSymbol || null,
    };
};

export const fetchBalance = async () => {
    const data = await request('/api/accounts/balance', { errorMessage: '잔액 조회 실패' });
    return data.balance;
};

// 포지션 응답을 화면용으로 바꾼다. 포지션이 없으면("NONE") null.
// 수량은 주문에 그대로 보내야 해서 문자열로 두고, 가격·금액은 숫자로 바꾼다.
const toPosition = (data, symbol) => {
    const side = data ? toSide(data.position) : null;
    if (!side) return null;
    return {
        symbol: data.symbol || symbol,
        side,
        quantity: data.quantity,
        sellableQuantity: data.sellableQuantity,
        avgEntryPrice: toPositivePrice(data.avgEntryPrice),
        leverage: Number(data.leverage),
        margin: Number(data.margin),
        liquidationPrice: toPositivePrice(data.liquidationPrice),
        takeProfitPrice: toPositivePrice(data.takeProfitPrice),
        stopLossPrice: toPositivePrice(data.stopLossPrice),
    };
};

export const fetchPosition = async (symbol) => {
    const data = await request(`/api/accounts/position?symbol=${encodeURIComponent(symbol)}`, {
        errorMessage: '포지션 조회 실패',
    });
    return toPosition(data, symbol);
};

// 익절·손절가 설정. 두 값을 통째로 덮어쓰며 null이면 해제된다. 바뀐 포지션을 돌려준다.
export const updateTpSl = async (symbol, takeProfitPrice, stopLossPrice) => {
    const data = await request('/api/accounts/position/tp-sl', {
        method: 'PUT',
        body: { symbol, takeProfitPrice, stopLossPrice },
        errorMessage: '익절·손절 설정 실패',
    });
    return toPosition(data, symbol);
};

// 진입 주문. type은 'limit' | 'market', margin은 증거금(주문 금액), price는 지정가일 때만 쓴다.
export const placeEntryOrder = ({ symbol, type, side, price, margin, leverage }) => {
    const isLimit = type === 'limit';
    return request(isLimit ? '/api/limit/orders/buy' : '/api/market/orders/buy', {
        method: 'POST',
        body: isLimit
            ? { symbol, price, orderPrice: margin, leverage, position: side }
            : { symbol, orderPrice: margin, leverage, position: side },
        errorMessage: '주문 실패',
    });
};

// 포지션 종료 주문. 시장가는 바로 체결되고, 지정가는 미체결 주문으로 등록된다.
export const placeCloseOrder = ({ symbol, type, price, quantity }) => {
    const isLimit = type === 'limit';
    return request(isLimit ? '/api/limit/orders/sell' : '/api/market/orders/sell', {
        method: 'POST',
        body: isLimit ? { symbol, price, quantity } : { symbol, quantity },
        errorMessage: '종료 주문 실패',
    });
};

// 미체결 지정가 주문 목록. 항목은 BE 필드 이름을 그대로 쓴다. 없으면 BE가 빈 본문을 준다.
export const fetchPendingOrders = async () => {
    const data = await request('/api/limit/orders/pending/orders', { errorMessage: '미체결 주문 조회 실패' });
    return (data && data.orders) || [];
};

export const cancelOrder = (orderId) =>
    request('/api/limit/orders/cancel/orders', {
        method: 'DELETE',
        body: { orderId },
        errorMessage: '주문 취소 실패',
    });

// 매매 기록 한 페이지: { trades, totalElements, totalPages, hasNext }. 항목은 BE 필드 이름을 그대로 쓴다.
export const fetchTradeHistory = async (page, size) => {
    const data = await request(`/api/orders/history?page=${page}&size=${size}`, {
        errorMessage: '매매기록 조회 실패',
    });
    return {
        trades: (data && data.trades) || [],
        totalElements: (data && data.totalElements) || 0,
        totalPages: (data && data.totalPages) || 0,
        hasNext: Boolean(data && data.hasNext),
    };
};

// 최근 days일의 거래 통계: { summary, daily }
export const fetchTradeStats = (days) => request(`/api/orders/stats?days=${days}`, { errorMessage: '거래 통계 조회 실패' });

// 광고 충전 정보: { amount, dailyLimit, remainingCount }
export const fetchRechargeInfo = () => request('/api/accounts/recharge', { errorMessage: '충전 정보 조회 실패' });

// 충전 요청: { balance, rechargedAmount, remainingCount }
export const requestRecharge = () =>
    request('/api/accounts/recharge', { method: 'POST', errorMessage: '충전에 실패했습니다.' });

// /ws/profit의 PROFIT 메시지를 화면용으로 바꾼다. 포지션이 전부 닫히면 position이 "NONE"으로 오고 side는 null이 된다.
export const toProfitUpdate = (data) => {
    const side = toSide(data.position);
    return {
        // 종목이 여럿이면 종목별로 메시지가 온다.
        symbol: data.symbol,
        side,
        profitAmount: Number(data.profitAmount),
        roe: toNumberOrNull(data.roe),
        marginRatio: toNumberOrNull(data.marginRatio),
        currentPrice: toNumberOrNull(data.currentPrice),
        // 포지션의 방향·수량·평단가·청산가·익절가·손절가를 이어 붙인 값. 바뀌면 계좌를 다시 조회해야 한다.
        signature: [
            side,
            data.quantity,
            data.avgEntryPrice,
            data.liquidationPrice,
            data.takeProfitPrice,
            data.stopLossPrice,
        ].join('|'),
    };
};
