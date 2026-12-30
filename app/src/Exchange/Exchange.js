import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import { useToast } from '../Toast/ToastContext';
import { request } from '../api/client';
import { subscribeUpbit } from './upbit';
import { useProfitSocket } from './useProfitSocket';
import { ORDER_SETTLE_DELAY_MS, useTradingAccount } from './useTradingAccount';
import { SIDE_LABELS, toSide, unrealizedProfit } from './tradingMath';
import TickerBar from './TickerBar';
import PriceChart from './PriceChart';
import OrderPanel from './OrderPanel';
import AccountTabs from './AccountTabs';
import ClosePositionModal from './ClosePositionModal';
import TpSlModal from './TpSlModal';
import RechargeModal from './RechargeModal';
import './Exchange.css';

// 시세는 체결마다 오므로 화면에는 이 간격으로만 반영한다.
const TICKER_UPDATE_INTERVAL_MS = 250;

// 웹소켓 NOTIFICATION의 event별 토스트 종류와, message가 비어 있을 때 쓸 문구.
const NOTIFICATION_TOAST_TYPES = {
    LIMIT_FILLED: 'success',
    TAKE_PROFIT: 'success',
    STOP_LOSS: 'warning',
    LIQUIDATION: 'error',
    LIMIT_REJECTED: 'error',
};
const NOTIFICATION_FALLBACK_MESSAGES = {
    LIMIT_FILLED: '지정가 주문이 체결되었습니다.',
    TAKE_PROFIT: '익절가에 도달해 포지션이 청산되었습니다.',
    STOP_LOSS: '손절가에 도달해 포지션이 청산되었습니다.',
    LIQUIDATION: '포지션이 강제 청산되었습니다.',
    LIMIT_REJECTED: '지정가 주문이 거부되어 취소되었습니다.',
};

const toNumberOrNull = (value) => {
    if (value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 서버가 응답한 오류면 그 메시지를, 연결 실패면 안내 문구를 보여 준다.
const errorText = (error) => (error.status ? error.message : '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.');

const Exchange = () => {
    const navigate = useNavigate();
    const { isLoggedIn } = useContext(AuthContext);
    const showToast = useToast();
    const {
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
    } = useTradingAccount(isLoggedIn);

    // 업비트 시세: { price, changeRate, changePrice, high, low, tradeValue24h }
    const [ticker, setTicker] = useState(null);
    // 웹소켓으로 받은 실시간 손익: { side, profitAmount, roe, marginRatio, currentPrice }
    const [live, setLive] = useState(null);
    const [closeType, setCloseType] = useState(null); // 청산 창: 'market' | 'limit' | null
    const [showTpSl, setShowTpSl] = useState(false);
    const [showRecharge, setShowRecharge] = useState(false);
    // 포지션의 방향·수량·평단가·청산가·익절가·손절가를 이어 붙인 값. 바뀌면 계좌를 다시 조회한다.
    const positionSignature = useRef('');

    useEffect(() => {
        let latest = null;
        let timer = null;
        const socket = subscribeUpbit('ticker', (message) => {
            latest = {
                price: message.trade_price,
                changeRate: message.signed_change_rate,
                changePrice: message.signed_change_price,
                high: message.high_price,
                low: message.low_price,
                tradeValue24h: message.acc_trade_price_24h,
            };
            if (timer !== null) return;
            timer = setTimeout(() => {
                timer = null;
                setTicker(latest);
            }, TICKER_UPDATE_INTERVAL_MS);
        });
        return () => {
            socket.close();
            clearTimeout(timer);
        };
    }, []);

    const handleProfit = useCallback(
        (data) => {
            // position은 "LONG", "SHORT", 또는 포지션이 전부 닫혔을 때 "NONE"이다.
            const side = toSide(data.position);
            setLive(
                side
                    ? {
                          side,
                          profitAmount: Number(data.profitAmount),
                          roe: toNumberOrNull(data.roe),
                          marginRatio: toNumberOrNull(data.marginRatio),
                          currentPrice: toNumberOrNull(data.currentPrice),
                      }
                    : null
            );
            const signature = [
                side,
                data.btcBalance,
                data.avgEntryPrice,
                data.liquidationPrice,
                data.takeProfitPrice,
                data.stopLossPrice,
            ].join('|');
            if (signature !== positionSignature.current) {
                positionSignature.current = signature;
                refresh();
            }
        },
        [refresh]
    );

    // 지정가 체결, 익절·손절, 강제 청산 등은 화면 밖에서 일어나므로 알림을 띄우고 계좌를 다시 조회한다.
    const handleNotification = useCallback(
        (data) => {
            showToast(
                data.message || NOTIFICATION_FALLBACK_MESSAGES[data.event] || '새 알림이 도착했습니다.',
                NOTIFICATION_TOAST_TYPES[data.event] || 'info'
            );
            refreshAfterOrder();
        },
        [showToast, refreshAfterOrder]
    );

    const socketStatus = useProfitSocket({
        enabled: isLoggedIn,
        onProfit: handleProfit,
        onNotification: handleNotification,
        onReconnect: refresh,
    });

    // 연결이 끊긴 동안에는 마지막으로 받은 손익이 낡은 값이라 쓰지 않는다.
    useEffect(() => {
        if (socketStatus !== 'open') setLive(null);
    }, [socketStatus]);

    // 포지션이 전부 닫히면 청산·익절손절 창도 닫는다.
    useEffect(() => {
        if (!position) {
            setCloseType(null);
            setShowTpSl(false);
        }
    }, [position]);

    const currentPrice = ticker ? ticker.price : null;

    // 계좌 조회 값에 실시간 손익을 합친 포지션. 웹소켓 값이 없으면 시세로 직접 계산한다(증거금 비율은 제외).
    const positionView = useMemo(() => {
        if (!position) return null;
        const liveData = live && live.side === position.side ? live : null;
        const markPrice = (liveData && liveData.currentPrice) || currentPrice;
        let pnl = liveData ? liveData.profitAmount : null;
        if (pnl === null && markPrice && position.avgEntryPrice) {
            pnl = unrealizedProfit(position.side, position.avgEntryPrice, Number(position.btcAmount), markPrice);
        }
        let roe = liveData ? liveData.roe : null;
        if (roe === null && pnl !== null && position.margin > 0) roe = (pnl / position.margin) * 100;
        return { ...position, markPrice, pnl, roe, marginRatio: liveData ? liveData.marginRatio : null };
    }, [position, live, currentPrice]);

    const avgEntryPrice = position ? position.avgEntryPrice : null;
    const liquidationPrice = position ? position.liquidationPrice : null;
    const takeProfitPrice = position ? position.takeProfitPrice : null;
    const stopLossPrice = position ? position.stopLossPrice : null;
    const chartLines = useMemo(
        () => [
            { id: 'avg-entry-price', label: '평단가', price: avgEntryPrice, tone: 'entry' },
            { id: 'liquidation-price', label: '청산가', price: liquidationPrice, tone: 'liquidation' },
            { id: 'take-profit-price', label: '익절가', price: takeProfitPrice, tone: 'takeProfit' },
            { id: 'stop-loss-price', label: '손절가', price: stopLossPrice, tone: 'stopLoss' },
        ],
        [avgEntryPrice, liquidationPrice, takeProfitPrice, stopLossPrice]
    );

    const requireLogin = () => {
        showToast('로그인이 필요한 서비스입니다.', 'info');
        navigate('/login');
    };

    const saveTpSl = async (takeProfit, stopLoss) => {
        const data = await request('/api/accounts/position/tp-sl', {
            method: 'PUT',
            body: { takeProfitPrice: takeProfit, stopLossPrice: stopLoss },
            errorMessage: '익절·손절 설정 실패',
        });
        applyPosition(data);
    };

    // 시장가 진입과 함께 입력한 익절·손절가를 건다. 설정은 두 값을 통째로 덮어쓰므로,
    // 입력하지 않은 쪽은 포지션에 이미 걸려 있던 값을 그대로 다시 보낸다.
    const applyEntryTpSl = async (takeProfit, stopLoss) => {
        const attempt = async () => {
            const current = await request('/api/accounts/position', { errorMessage: '포지션 조회 실패' });
            await saveTpSl(
                takeProfit || (current && current.takeProfitPrice) || null,
                stopLoss || (current && current.stopLossPrice) || null
            );
        };
        try {
            try {
                await attempt();
            } catch (error) {
                // 체결이 아직 반영되지 않아 포지션이 없다고 나오면 잠시 뒤 한 번 더 시도한다.
                if (error.code !== 'NO_POSITION') throw error;
                await wait(ORDER_SETTLE_DELAY_MS);
                await attempt();
            }
            showToast('익절·손절가가 설정되었습니다.', 'success');
        } catch (error) {
            console.error('익절·손절 설정 오류:', error);
            showToast(`진입 주문은 실행됐지만 익절·손절 설정에 실패했습니다. ${errorText(error)}`, 'error');
        }
    };

    // 롱/숏 진입
    const submitEntry = async ({ side, type, price, amount, leverage, takeProfit, stopLoss }) => {
        const isLimit = type === 'limit';
        try {
            await request(isLimit ? '/api/limit/orders/buy' : '/api/market/orders/buy', {
                method: 'POST',
                body: isLimit
                    ? {
                          price,
                          btcPrice: String(currentPrice),
                          orderPrice: amount,
                          leverage,
                          position: side,
                          sellOrBuy: 'BUY',
                      }
                    : { orderPrice: amount, leverage, position: side, sellOrBuy: 'BUY' },
                errorMessage: '주문 실패',
            });
        } catch (error) {
            console.error('주문 오류:', error);
            showToast(errorText(error), 'error');
            return false;
        }

        showToast(
            isLimit
                ? `${SIDE_LABELS[side]} 지정가 주문이 등록되었습니다.`
                : `${SIDE_LABELS[side]} 시장가 주문이 실행되었습니다.`,
            'success'
        );
        if (!isLimit && (takeProfit || stopLoss)) await applyEntryTpSl(takeProfit, stopLoss);
        refreshAfterOrder();
        return true;
    };

    // 보유 포지션 청산(판매)
    const submitClose = async ({ type, price, btcAmount }) => {
        const isLimit = type === 'limit';
        const side = position.side;
        try {
            await request(isLimit ? '/api/limit/orders/sell' : '/api/market/orders/sell', {
                method: 'POST',
                body: isLimit
                    ? { price, btcPrice: String(currentPrice), btcAmount, position: side, sellOrBuy: 'SELL' }
                    : { btcAmount, position: side, sellOrBuy: 'SELL' },
                errorMessage: '청산 주문 실패',
            });
        } catch (error) {
            console.error('청산 주문 오류:', error);
            showToast(errorText(error), 'error');
            // 판매 가능 수량이 바뀌었을 수 있으니 다시 조회한다.
            refresh();
            return false;
        }

        showToast(
            isLimit
                ? `${SIDE_LABELS[side]} 포지션 지정가 청산 주문이 등록되었습니다.`
                : `${SIDE_LABELS[side]} 포지션 시장가 청산이 실행되었습니다.`,
            'success'
        );
        refreshAfterOrder();
        return true;
    };

    const submitTpSl = async ({ takeProfitPrice: takeProfit, stopLossPrice: stopLoss }) => {
        try {
            await saveTpSl(takeProfit, stopLoss);
        } catch (error) {
            console.error('익절·손절 설정 오류:', error);
            showToast(errorText(error), 'error');
            return false;
        }
        showToast(takeProfit || stopLoss ? '익절·손절가가 설정되었습니다.' : '익절·손절가가 해제되었습니다.', 'success');
        return true;
    };

    const cancelOrder = async (orderId) => {
        try {
            await request('/api/limit/orders/cancel/orders', {
                method: 'DELETE',
                body: { orderId },
                errorMessage: '주문 취소 실패',
            });
            showToast('주문이 취소되었습니다.', 'success');
        } catch (error) {
            console.error('주문 취소 오류:', error);
            showToast(errorText(error), 'error');
        }
        refreshAfterOrder();
    };

    const warnInvalid = (message) => showToast(message, 'warning');

    return (
        <div className="exchange-page">
            <TickerBar ticker={ticker} />

            <div className="exchange-grid">
                <section className="exchange-chart exchange-panel" aria-label="차트">
                    <PriceChart lines={chartLines} />
                </section>

                <aside className="exchange-order exchange-panel" aria-label="주문">
                    <OrderPanel
                        isLoggedIn={isLoggedIn}
                        balance={balance}
                        currentPrice={currentPrice}
                        config={config}
                        hasPosition={position !== null}
                        rechargeInfo={rechargeInfo}
                        onOpenRecharge={() => setShowRecharge(true)}
                        onSubmit={submitEntry}
                        onRequireLogin={requireLogin}
                        onInvalid={warnInvalid}
                    />
                </aside>

                <section className="exchange-account exchange-panel" aria-label="내 거래 정보">
                    <AccountTabs
                        isLoggedIn={isLoggedIn}
                        position={positionView}
                        pendingOrders={pendingOrders}
                        recentTrades={recentTrades}
                        warningRatio={config.liquidationWarningRatio}
                        socketStatus={socketStatus}
                        onClosePosition={setCloseType}
                        onEditTpSl={() => setShowTpSl(true)}
                        onCancelOrder={cancelOrder}
                    />
                </section>
            </div>

            {closeType && positionView && (
                <ClosePositionModal
                    position={positionView}
                    initialType={closeType}
                    onSubmit={submitClose}
                    onClose={() => setCloseType(null)}
                    onInvalid={warnInvalid}
                />
            )}
            {showTpSl && positionView && (
                <TpSlModal
                    position={positionView}
                    onSubmit={submitTpSl}
                    onClose={() => setShowTpSl(false)}
                    onInvalid={warnInvalid}
                />
            )}
            {showRecharge && rechargeInfo && (
                <RechargeModal
                    info={rechargeInfo}
                    onClose={() => setShowRecharge(false)}
                    onRecharged={applyRecharge}
                    onFailed={refresh}
                />
            )}
        </div>
    );
};

export default Exchange;
