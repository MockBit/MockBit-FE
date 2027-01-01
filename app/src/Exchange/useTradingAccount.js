import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBalance, fetchPendingOrders, fetchPosition, fetchRechargeInfo, fetchTradeHistory } from '../api/trading';

// 체결이 주문 응답보다 늦게 반영될 수 있어, 주문 성공 후 한 번 더 조회한다.
export const ORDER_SETTLE_DELAY_MS = 1500;
const RECENT_TRADE_COUNT = 10;

// 거래 화면이 쓰는 계좌 상태: 잔액, symbol 종목의 포지션, 미체결 주문, 최근 체결, 충전 정보.
export const useTradingAccount = (isLoggedIn, symbol) => {
    const [balance, setBalance] = useState(null);
    const [position, setPosition] = useState(null);
    const [pendingOrders, setPendingOrders] = useState([]);
    const [recentTrades, setRecentTrades] = useState([]);
    // 광고 충전 정보({ amount, dailyLimit, remainingCount }). 조회 전이거나 비로그인이면 null.
    const [rechargeInfo, setRechargeInfo] = useState(null);

    const refreshSeq = useRef(0);
    const settleTimer = useRef(null);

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
        const load = async (label, fetcher, apply) => {
            try {
                const data = await fetcher();
                if (seq === refreshSeq.current) apply(data);
            } catch (error) {
                console.error(`${label} 조회 오류:`, error);
            }
        };

        await Promise.all([
            load('잔액', fetchBalance, setBalance),
            load('포지션', () => fetchPosition(symbol), setPosition),
            load('미체결 주문', fetchPendingOrders, setPendingOrders),
            load('최근 체결', () => fetchTradeHistory(0, RECENT_TRADE_COUNT), (history) => setRecentTrades(history.trades)),
            load('충전 정보', fetchRechargeInfo, setRechargeInfo),
        ]);
    }, [isLoggedIn, symbol]);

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

    return {
        balance,
        position,
        pendingOrders,
        recentTrades,
        rechargeInfo,
        refresh,
        refreshAfterOrder,
        applyRecharge,
        // 익절·손절 설정 응답으로 받은 포지션을 바로 반영한다.
        applyPosition: setPosition,
    };
};
