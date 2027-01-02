import React, { useContext, useEffect, useRef, useState } from 'react';
import { init, dispose, FormatDateType, LoadDataType, utils } from 'klinecharts';
import { ThemeContext } from '../Theme/ThemeContext';
import { errorText } from '../Community/errorText';
import { MONTH_UNIT, fetchCandles, isRetryableMarketError } from '../api/markets';
import { mergeTrade, monthLabel } from './candles';
import { DEFAULT_INTERVAL, loadPinned, savePinned } from './chartIntervals';
import { attachPickButton } from './chartPickButton';
import IntervalMenu from './IntervalMenu';
import { onMarketReconnect, subscribeMarket } from './marketSocket';
import { refreshPriceLineRange, showPriceLines } from './priceLineOverlay';

const CHART_ELEMENT_ID = 'kline-chart';

// 처음 캔들을 받지 못했을 때 다시 시도하는 간격. 실패할 때마다 두 배로 늘리고 MAX에서 멈춘다.
const RETRY_FIRST_DELAY_MS = 2000;
const RETRY_MAX_DELAY_MS = 30000;
// 이전 캔들을 받지 못한 뒤에는 이만큼 쉬었다가 다시 받는다 (차트를 끄는 동안 요청이 줄줄이 나가지 않도록).
const OLDER_RETRY_GAP_MS = 3000;

// 가격선 모양. 이름표 글자가 흰색이라 두 테마 모두 흰 글자가 읽히는 색을 쓴다.
// 색은 포지션 카드와 맞춘다(청산가는 주의 색, 손절가는 손실 색). 청산가만 실선이고 나머지는 점선이다.
const LINE_STYLES = {
    entry: { light: '#2563eb', dark: '#3b82f6' },
    liquidation: { light: '#c2410c', dark: '#d97706', solid: true },
    takeProfit: { light: '#0f8f83', dark: '#14a38f' },
    stopLoss: { light: '#dc2626', dark: '#ef4444' },
};

// market 종목의 캔들 차트. lines는 [{ label, price, tone }]이고 price가 null인 선은 그리지 않는다.
// 차트에 마우스를 올리면 십자선 높이에 "+" 버튼이 뜨고, 누르면 그 가격으로 onPickPrice(가격)를 부른다.
// pickTarget은 그 가격이 들어갈 칸의 이름("주문 가격", "종료 가격")이고, 넣을 칸이 없으면 null이다(버튼을 띄우지 않는다).
const PriceChart = ({ market, lines, pickTarget, onPickPrice }) => {
    const { theme } = useContext(ThemeContext);
    const [chart, setChart] = useState(null);
    // 고른 시간 간격. 기억하지 않아서 거래 화면을 열 때마다 일봉으로 시작한다.
    const [timeframe, setTimeframe] = useState(DEFAULT_INTERVAL);
    // 바에 고정한 간격들. 브라우저에 기억해 두고 다음 방문 때 이어 쓴다.
    const [pinned, setPinned] = useState(loadPinned);
    // 캔들을 받지 못했을 때 차트 위에 보여 줄 안내. 문제가 없으면 빈 문자열.
    const [notice, setNotice] = useState('');
    const themeRef = useRef(theme);
    themeRef.current = theme;
    const onPickPriceRef = useRef(onPickPrice);
    onPickPriceRef.current = onPickPrice;
    // 지금 차트의 "+" 버튼
    const pickButton = useRef(null);

    const { symbol, priceDecimals } = market;

    const changePinned = (next) => {
        setPinned(next);
        savePinned(next);
    };

    // 차트 생성, 캔들 조회, 실시간 체결 구독. 종목이나 시간 간격이 바뀌면 통째로 다시 만든다.
    useEffect(() => {
        const chartInstance = init(CHART_ELEMENT_ID, { styles: themeRef.current });
        // 가격은 종목의 소수 자릿수로, 거래량은 분봉에서도 보이도록 소수 4자리까지 표시한다.
        chartInstance.setPriceVolumePrecision(priceDecimals, 4);
        // 월봉의 가로축 눈금은 "2027-01"처럼 연-월로 적는다. 차트 기본값은 앞 눈금과 해가 다르면 연도만 적는데,
        // 눈금이 여러 달 간격이면 "2024"가 5월 자리에 찍히고 어떤 해는 빠져 보인다.
        // 십자선 아래의 날짜와 위쪽 Time 표시는 기본값 그대로 둔다.
        if (timeframe === MONTH_UNIT) {
            chartInstance.setCustomApi({
                formatDate: (dateTimeFormat, timestamp, format, type) =>
                    type === FormatDateType.XAxis
                        ? monthLabel(timestamp)
                        : utils.formatDate(dateTimeFormat, timestamp, format),
            });
        }
        pickButton.current = attachPickButton(chartInstance, (price) => onPickPriceRef.current(price));
        setChart(chartInstance);
        let disposed = false;
        let retryTimer = null;
        let attempt = 0;
        setNotice('');

        const loadCandles = () => {
            fetchCandles(symbol, timeframe)
                .then(({ candles, hasMore }) => {
                    if (disposed) return;
                    chartInstance.applyNewData(candles, hasMore);
                    // 캔들이 들어왔으니 가격선이 보이도록 축 범위를 맞춘다.
                    refreshPriceLineRange(chartInstance);
                    setNotice('');
                })
                .catch((error) => {
                    console.error('차트 데이터 오류:', error);
                    if (disposed) return;
                    // 종목이나 요청이 잘못된 경우는 다시 해도 같으니 서버 문구만 보여 준다.
                    if (!isRetryableMarketError(error)) {
                        setNotice(errorText(error));
                        return;
                    }
                    // 서버가 잠시 시세를 받아오지 못한 경우 등: 간격을 늘려 가며 다시 시도한다.
                    setNotice('차트 데이터를 불러오지 못했습니다. 다시 시도하는 중입니다...');
                    retryTimer = setTimeout(loadCandles, Math.min(RETRY_FIRST_DELAY_MS * 2 ** attempt, RETRY_MAX_DELAY_MS));
                    attempt += 1;
                });
        };
        loadCandles();

        // 차트를 왼쪽 끝까지 넘기면 그보다 이전 캔들을 이어서 불러온다.
        let olderBlockedUntil = 0;
        chartInstance.setLoadDataCallback(async ({ type, data, callback }) => {
            if (type !== LoadDataType.Forward || !data) {
                callback([], false);
                return;
            }
            // 방금 실패했으면 잠시 쉰다. "더 있음"으로 남겨 두어 조금 뒤에 다시 넘기면 불러온다.
            if (Date.now() < olderBlockedUntil) {
                callback([], true);
                return;
            }
            try {
                const older = await fetchCandles(symbol, timeframe, data.timestamp);
                if (!disposed) callback(older.candles, older.hasMore);
            } catch (error) {
                console.error('추가 차트 데이터 오류:', error);
                if (disposed) return;
                // 잠시 뒤 다시 해 볼 만한 실패면 "더 있음"으로 남겨, 차트를 다시 왼쪽으로 넘길 때 또 불러오게 한다.
                const retryable = isRetryableMarketError(error);
                if (retryable) olderBlockedUntil = Date.now() + OLDER_RETRY_GAP_MS;
                callback([], retryable);
            }
        });

        // 서버는 구독한 뒤의 체결만 보내므로 받은 체결을 그대로 마지막 캔들에 더한다.
        const tradeSubscription = subscribeMarket(symbol, 'trade', (trade) => {
            if (disposed) return;

            const dataList = chartInstance.getDataList();
            if (dataList.length === 0) return;
            const candle = mergeTrade(
                dataList[dataList.length - 1],
                { timestamp: trade.timestamp, price: trade.price, volume: trade.volume },
                timeframe
            );
            if (!candle) return;
            chartInstance.updateData(candle);
            refreshPriceLineRange(chartInstance);
        });

        // 시세 연결이 끊겼다가 다시 이어지면, 끊긴 동안의 체결이 빠졌으니 최근 캔들을 다시 받아 메운다.
        const stopWatchingReconnect = onMarketReconnect(async () => {
            try {
                const { candles, hasMore } = await fetchCandles(symbol, timeframe);
                if (disposed || candles.length === 0) return;
                const dataList = chartInstance.getDataList();
                // 처음 캔들을 아직 받지 못했으면 그쪽(loadCandles)이 채운다.
                if (dataList.length === 0) return;
                const lastTimestamp = dataList[dataList.length - 1].timestamp;
                if (candles[0].timestamp > lastTimestamp) {
                    // 오래 끊겨서 새로 받은 구간이 갖고 있던 캔들과 이어지지 않으면 통째로 바꾼다.
                    chartInstance.applyNewData(candles, hasMore);
                } else {
                    // 마지막 캔들은 서버 값으로 바꾸고, 그 뒤의 빠진 캔들을 차례로 잇는다.
                    candles
                        .filter((candle) => candle.timestamp >= lastTimestamp)
                        .forEach((candle) => chartInstance.updateData(candle));
                }
                refreshPriceLineRange(chartInstance);
            } catch (error) {
                console.error('끊긴 구간의 차트 데이터 오류:', error);
            }
        });

        // 창 크기나 화면 배치가 바뀌면 차트도 그 크기에 맞춘다.
        const element = document.getElementById(CHART_ELEMENT_ID);
        const resizeObserver = new ResizeObserver(() => chartInstance.resize());
        resizeObserver.observe(element);

        return () => {
            disposed = true;
            clearTimeout(retryTimer);
            resizeObserver.disconnect();
            tradeSubscription.close();
            stopWatchingReconnect();
            pickButton.current.destroy();
            dispose(CHART_ELEMENT_ID);
        };
    }, [timeframe, symbol, priceDecimals]);

    useEffect(() => {
        if (chart) chart.setStyles(theme);
    }, [chart, theme]);

    useEffect(() => {
        if (chart) pickButton.current.setLabel(pickTarget);
    }, [chart, pickTarget]);

    useEffect(() => {
        if (!chart) return;
        showPriceLines(
            chart,
            lines
                .filter((line) => line.price !== null)
                .map((line) => {
                    const style = LINE_STYLES[line.tone];
                    return { label: line.label, price: line.price, color: style[theme], solid: Boolean(style.solid) };
                })
        );
    }, [chart, lines, theme]);

    return (
        <div className="chart-panel">
            <div className="chart-toolbar">
                <IntervalMenu
                    selected={timeframe}
                    pinned={pinned}
                    onSelect={setTimeframe}
                    onSavePinned={changePinned}
                />
                {notice && (
                    <span className="chart-notice" role="status">
                        {notice}
                    </span>
                )}
            </div>
            <div id={CHART_ELEMENT_ID} className="kline-chart"></div>
        </div>
    );
};

// 시세가 바뀔 때마다 다시 그리지 않도록 종목이나 lines가 바뀔 때만 렌더링한다.
export default React.memo(PriceChart);
