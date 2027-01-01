import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import { useMarkets } from '../Market/MarketContext';
import { useToast } from '../Toast/ToastContext';
import {
    cancelOrder,
    fetchPosition,
    placeCloseOrder,
    placeEntryOrder,
    toProfitUpdate,
    updateTpSl,
} from '../api/trading';
import { checkSession } from '../api/users';
import { subscribeMarket } from './marketSocket';
import { useProfitSocket } from './useProfitSocket';
import { ORDER_SETTLE_DELAY_MS, useTradingAccount } from './useTradingAccount';
import { SIDE_LABELS, snapPrice, unrealizedProfit } from './tradingMath';
import TickerBar from './TickerBar';
import PriceChart from './PriceChart';
import OrderBook from './OrderBook';
import OrderPanel from './OrderPanel';
import AccountTabs from './AccountTabs';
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
    TAKE_PROFIT: '익절가에 도달해 포지션이 종료되었습니다.',
    STOP_LOSS: '손절가에 도달해 포지션이 종료되었습니다.',
    LIQUIDATION: '포지션이 강제 청산되었습니다.',
    LIMIT_REJECTED: '지정가 주문이 거부되어 취소되었습니다.',
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 서버가 응답한 오류면 그 메시지를, 연결 실패면 안내 문구를 보여 준다.
const errorText = (error) => (error.status ? error.message : '서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.');

// 이미 걸려 있는 익절·손절가를 다시 보낼 때의 값.
const priceOrNull = (price) => (price !== null ? String(price) : null);

// market 종목의 거래 화면: 시세 바 / 차트 + 호가 + 주문 패널 / 포지션·주문 탭
const TradingView = ({ market }) => {
    const navigate = useNavigate();
    const { isLoggedIn } = useContext(AuthContext);
    const { tradingConfig } = useMarkets();
    const showToast = useToast();
    const {
        balance,
        position,
        pendingOrders,
        recentTrades,
        rechargeInfo,
        refresh,
        refreshAfterOrder,
        applyRecharge,
        applyPosition,
    } = useTradingAccount(isLoggedIn, market.symbol);

    // 실시간 시세: { price, changeRate, changePrice, high, low, tradeValue24h }
    const [ticker, setTicker] = useState(null);
    // 웹소켓으로 받은 실시간 손익: { side, profitAmount, roe, marginRatio, currentPrice }
    const [live, setLive] = useState(null);
    // 주문 패널에서 보고 있는 탭: 'entry'(진입) | 'close'(종료)
    const [orderMode, setOrderMode] = useState('entry');
    // 포지션 카드에서 누른 종료 버튼({ type: 'market' | 'limit', seq }). 주문 패널이 종료 탭을 그 종류로 채운다.
    const [closeRequest, setCloseRequest] = useState(null);
    const [showTpSl, setShowTpSl] = useState(false);
    const [showRecharge, setShowRecharge] = useState(false);
    // 호가창에서 고른 가격({ price, target, seq }). target은 고를 때 보고 있던 주문 패널 탭이고,
    // 같은 가격을 다시 눌러도 주문 패널이 알 수 있게 번호를 붙인다.
    const [pickedPrice, setPickedPrice] = useState(null);
    // 마지막으로 받은 포지션 상태. 바뀌면 계좌를 다시 조회한다.
    const positionSignature = useRef('');
    // 호가의 가격 간격(가격 단위). 호가를 받기 전에는 null.
    const priceStep = useRef(null);
    const rememberPriceStep = useCallback((step) => {
        priceStep.current = step;
    }, []);

    useEffect(() => {
        let latest = null;
        let timer = null;
        const socket = subscribeMarket(market.symbol, 'ticker', (message) => {
            latest = {
                price: message.price,
                changeRate: message.changeRate,
                changePrice: message.changePrice,
                high: message.high,
                low: message.low,
                tradeValue24h: message.tradeValue24h,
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
    }, [market.symbol]);

    const handleProfit = useCallback(
        (data) => {
            const update = toProfitUpdate(data);
            // 종목이 여럿이면 종목별로 메시지가 온다. 이 화면의 종목이 아니면 넘긴다.
            if (update.symbol !== market.symbol) return;

            setLive(
                update.side
                    ? {
                          side: update.side,
                          profitAmount: update.profitAmount,
                          roe: update.roe,
                          marginRatio: update.marginRatio,
                          currentPrice: update.currentPrice,
                      }
                    : null
            );
            if (update.signature !== positionSignature.current) {
                positionSignature.current = update.signature;
                refresh();
            }
        },
        [market.symbol, refresh]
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
        // 다른 기기에서 비밀번호를 바꾸면 서버가 이 연결을 닫는다. 로그인이 만료됐는지 확인한다.
        onDisconnect: checkSession,
    });

    // 연결이 끊긴 동안에는 마지막으로 받은 손익이 낡은 값이라 쓰지 않는다.
    useEffect(() => {
        if (socketStatus !== 'open') setLive(null);
    }, [socketStatus]);

    // 포지션이 전부 닫히면 주문 패널은 진입 탭으로 돌아가고 익절·손절 창도 닫는다.
    useEffect(() => {
        if (!position) {
            setOrderMode('entry');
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
            pnl = unrealizedProfit(position.side, position.avgEntryPrice, Number(position.quantity), markPrice);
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
            { label: '평단가', price: avgEntryPrice, tone: 'entry' },
            { label: '청산가', price: liquidationPrice, tone: 'liquidation' },
            { label: '익절가', price: takeProfitPrice, tone: 'takeProfit' },
            { label: '손절가', price: stopLossPrice, tone: 'stopLoss' },
        ],
        [avgEntryPrice, liquidationPrice, takeProfitPrice, stopLossPrice]
    );

    // 호가에서 고른 가격은 지금 보이는 탭의 가격 칸에만 넣는다. 종료 탭인데 포지션이 없으면 넣을 곳이 없다.
    const hasPosition = position !== null;
    const pickPrice = useCallback(
        (price) => {
            if (orderMode === 'close' && !hasPosition) return;
            setPickedPrice((prev) => ({ price, target: orderMode, seq: prev ? prev.seq + 1 : 1 }));
        },
        [orderMode, hasPosition]
    );

    // 차트에서 고른 가격은 호가에 나오는 가격과 같은 단위로 맞춘 뒤, 호가에서 고른 것과 똑같이 넣는다.
    const pickChartPrice = useCallback(
        (price) => {
            const snapped = snapPrice(price, priceStep.current, market.priceDecimals);
            if (snapped > 0) pickPrice(snapped);
        },
        [pickPrice, market.priceDecimals]
    );

    // 포지션 카드의 종료 버튼: 주문을 내지 않고, 주문 패널을 종료 탭으로 바꿔 그 종류를 골라 둔다.
    const requestClose = (type) => {
        setOrderMode('close');
        setCloseRequest((prev) => ({ type, seq: prev ? prev.seq + 1 : 1 }));
    };

    // 호가창과 차트에서 고른 가격이 들어갈 칸의 이름. 넣을 칸이 없으면 null.
    let pickTarget = '주문 가격';
    if (orderMode === 'close') pickTarget = hasPosition ? '종료 가격' : null;

    const requireLogin = () => {
        showToast('로그인이 필요한 서비스입니다.', 'info');
        navigate('/login');
    };

    const saveTpSl = async (takeProfit, stopLoss) => {
        applyPosition(await updateTpSl(market.symbol, takeProfit, stopLoss));
    };

    // 시장가 진입과 함께 입력한 익절·손절가를 건다. 설정은 두 값을 통째로 덮어쓰므로,
    // 입력하지 않은 쪽은 포지션에 이미 걸려 있던 값을 그대로 다시 보낸다.
    const applyEntryTpSl = async (takeProfit, stopLoss) => {
        const attempt = async () => {
            const current = await fetchPosition(market.symbol);
            await saveTpSl(
                takeProfit || (current ? priceOrNull(current.takeProfitPrice) : null),
                stopLoss || (current ? priceOrNull(current.stopLossPrice) : null)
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
            await placeEntryOrder({
                symbol: market.symbol,
                type,
                side,
                price,
                margin: amount,
                leverage,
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

    // 보유 포지션 종료
    const submitClose = async ({ type, price, quantity }) => {
        const isLimit = type === 'limit';
        const side = position.side;
        try {
            await placeCloseOrder({
                symbol: market.symbol,
                type,
                price,
                quantity,
            });
        } catch (error) {
            console.error('종료 주문 오류:', error);
            showToast(errorText(error), 'error');
            // 종료 가능 수량이 바뀌었을 수 있으니 다시 조회한다.
            refresh();
            return false;
        }

        showToast(
            isLimit
                ? `${SIDE_LABELS[side]} 포지션 지정가 종료 주문이 등록되었습니다.`
                : `${SIDE_LABELS[side]} 포지션을 시장가로 종료했습니다.`,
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

    const cancelPendingOrder = async (orderId) => {
        try {
            await cancelOrder(orderId);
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
            <TickerBar market={market} ticker={ticker} />

            <div className="exchange-grid">
                <section className="exchange-chart exchange-panel" aria-label="차트">
                    <PriceChart
                        market={market}
                        lines={chartLines}
                        pickTarget={pickTarget}
                        onPickPrice={pickChartPrice}
                    />
                </section>

                <section className="exchange-book exchange-panel" aria-label="호가">
                    <OrderBook
                        market={market}
                        ticker={ticker}
                        pickTarget={pickTarget}
                        onPickPrice={pickPrice}
                        onPriceStep={rememberPriceStep}
                    />
                </section>

                <aside className="exchange-order exchange-panel" aria-label="주문">
                    <OrderPanel
                        market={market}
                        isLoggedIn={isLoggedIn}
                        balance={balance}
                        currentPrice={currentPrice}
                        config={tradingConfig}
                        position={positionView}
                        rechargeInfo={rechargeInfo}
                        pickedPrice={pickedPrice}
                        mode={orderMode}
                        closeRequest={closeRequest}
                        onModeChange={setOrderMode}
                        onOpenRecharge={() => setShowRecharge(true)}
                        onSubmitEntry={submitEntry}
                        onSubmitClose={submitClose}
                        onRequireLogin={requireLogin}
                        onInvalid={warnInvalid}
                    />
                </aside>

                <section className="exchange-account exchange-panel" aria-label="내 거래 정보">
                    <AccountTabs
                        market={market}
                        isLoggedIn={isLoggedIn}
                        position={positionView}
                        pendingOrders={pendingOrders}
                        recentTrades={recentTrades}
                        warningRatio={tradingConfig.liquidationWarningRatio}
                        socketStatus={socketStatus}
                        onClosePosition={requestClose}
                        onEditTpSl={() => setShowTpSl(true)}
                        onCancelOrder={cancelPendingOrder}
                    />
                </section>
            </div>

            {showTpSl && positionView && (
                <TpSlModal
                    market={market}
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

// 거래 화면. 종목은 주소(/exchange/BTC)에서 정하고, 없거나 모르는 종목이면 기본 종목을 쓴다.
// 종목이 바뀌면 화면 상태를 처음부터 다시 만든다.
const Exchange = () => {
    const { symbol } = useParams();
    const { markets, defaultMarket } = useMarkets();
    const requested = symbol ? symbol.toUpperCase() : null;
    const market = markets.find((item) => item.symbol === requested) || defaultMarket;

    return <TradingView key={market.symbol} market={market} />;
};

export default Exchange;
