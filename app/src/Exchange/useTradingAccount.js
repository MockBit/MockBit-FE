import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from '../api/client';
import { toPositivePrice, toSide } from './tradingMath';

// 체결이 주문 응답보다 늦게 반영될 수 있어, 주문 성공 후 한 번 더 조회한다.
export const ORDER_SETTLE_DELAY_MS = 1500;
const RECENT_TRADE_COUNT = 10;

// GET /api/trading/config를 받기 전에 쓰는 값. 유지증거금률을 모르면 예상 청산가를 보여 주지 않는다.
const DEFAULT_CONFIG = {
    maintenanceMarginRate: null,
    maxLeverage: 100,
    minOrderPrice: null,
    liquidationWarningRatio: 80,
};

const toConfig = (data) => ({
    maintenanceMarginRate: Number(data.maintenanceMarginRate),
    maxLeverage: Number(data.maxLeverage),
    minOrderPrice: Number(data.minOrderPrice),
    liquidationWarningRatio: Number(data.liquidationWarningRatio),
});

// GET /api/accounts/position 응답을 화면용으로 바꾼다. 포지션이 없으면("NONE") null.
// 수량은 주문에 그대로 보내야 해서 문자열로 두고, 가격·금액은 숫자로 바꾼다.
export const toPosition = (data) => {
    const side = data ? toSide(data.position) : null;
    if (!side) return null;
    return {
        side,
        btcAmount: data.btcAmount,
        sellableBtc: data.sellableBtc,
        avgEntryPrice: toPositivePrice(data.avgEntryPrice),
        leverage: Number(data.leverage),
        margin: Number(data.margin),
        liquidationPrice: toPositivePrice(data.liquidationPrice),
        takeProfitPrice: toPositivePrice(data.takeProfitPrice),
        stopLossPrice: toPositivePrice(data.stopLossPrice),
    };
};

// 거래 화면이 쓰는 계좌 상태(잔액, 포지션, 미체결 주문, 최근 체결, 충전 정보)와 거래 설정.
export const useTradingAccount = (isLoggedIn) => {
    const [balance, setBalance] = useState(null);
    const [position, setPosition] = useState(null);
    const [pendingOrders, setPendingOrders] = useState([]);
    const [recentTrades, setRecentTrades] = useState([]);
    // 광고 충전 정보({ amount, dailyLimit, remainingCount }). 조회 전이거나 비로그인이면 null.
    const [rechargeInfo, setRechargeInfo] = useState(null);
    const [config, setConfig] = useState(DEFAULT_CONFIG);

    const refreshSeq = useRef(0);
    const settleTimer = useRef(null);

    // 거래 설정은 로그인 없이 조회할 수 있다.
    useEffect(() => {
        let cancelled = false;
        request('/api/trading/config', { errorMessage: '거래 설정 조회 실패' })
            .then((data) => {
                if (!cancelled && data) setConfig(toConfig(data));
            })
            .catch((error) => console.error('거래 설정 조회 오류:', error));
        return () => {
            cancelled = true;
        };
    }, []);

    const refresh = useCallback(async () => {
        refreshSeq.current += 1;
        const seq = refreshSeq.current;

        if (!isLoggedIn) {
            setBalance(null);
            setPosition(null);
            setPendingOrders([]);
            setRecentTrades([]);
            setRechargeInfo(null);
            return;
        }

        // 조회가 겹쳤을 때 늦게 도착한 이전 응답이 최신 값을 덮어쓰지 않게 한다.
        const load = async (label, path, apply) => {
            try {
                const data = await request(path, { errorMessage: `${label} 조회 실패` });
                if (seq === refreshSeq.current) apply(data);
            } catch (error) {
                console.error(`${label} 조회 오류:`, error);
            }
        };

        await Promise.all([
            load('잔액', '/api/accounts/balance', (data) => setBalance(data.balance)),
            load('포지션', '/api/accounts/position', (data) => setPosition(toPosition(data))),
            // 미체결 주문이 없으면 본문이 비어 있다.
            load('미체결 주문', '/api/limit/orders/pending/orders', (data) => setPendingOrders((data && data.orders) || [])),
            load('최근 체결', `/api/orders/history?page=0&size=${RECENT_TRADE_COUNT}`, (data) =>
                setRecentTrades((data && data.trades) || [])
            ),
            load('충전 정보', '/api/accounts/recharge', (data) => setRechargeInfo(data)),
        ]);
    }, [isLoggedIn]);

    // 처음 들어왔을 때와 로그인 상태가 바뀔 때 조회한다.
    useEffect(() => {
        refresh();
    }, [refresh]);

    useEffect(() => () => clearTimeout(settleTimer.current), []);

    const refreshAfterOrder = useCallback(() => {
        refresh();
        clearTimeout(settleTimer.current);
        settleTimer.current = setTimeout(refresh, ORDER_SETTLE_DELAY_MS);
    }, [refresh]);

    // 충전 성공: 응답의 잔액과 남은 횟수를 그대로 반영한다.
    const applyRecharge = useCallback((data) => {
        setBalance(data.balance);
        setRechargeInfo((prev) => (prev ? { ...prev, remainingCount: data.remainingCount } : prev));
    }, []);

    // TP/SL 설정 응답(GET /api/accounts/position과 같은 형식)을 바로 반영한다.
    const applyPosition = useCallback((data) => setPosition(toPosition(data)), []);

    return {
        balance,
        position,
        pendingOrders,
        recentTrades,
        rechargeInfo,
        config,
        refresh,
        refreshAfterOrder,
        applyRecharge,
        applyPosition,
    };
};
