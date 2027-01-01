import React, { useContext, useEffect, useRef, useState } from 'react';
import { init, dispose, LoadDataType } from 'klinecharts';
import { ThemeContext } from '../Theme/ThemeContext';
import { CANDLE_PAGE_SIZE, DAY_UNIT, fetchCandles, subscribeUpbit } from './upbit';
import { mergeTrade } from './candles';
import { refreshPriceLineRange, showPriceLines } from './priceLineOverlay';

const CHART_ELEMENT_ID = 'kline-chart';

const TIMEFRAMES = [
    { unit: '1', label: '1분' },
    { unit: '5', label: '5분' },
    { unit: '15', label: '15분' },
    { unit: '30', label: '30분' },
    { unit: '60', label: '1시간' },
    { unit: '240', label: '4시간' },
    { unit: DAY_UNIT, label: '일' },
];
const DEFAULT_TIMEFRAME = '15';

// 가격선 모양. 이름표 글자가 흰색이라 두 테마 모두 흰 글자가 읽히는 색을 쓴다.
// 색은 포지션 카드와 맞춘다(청산가는 주의 색, 손절가는 손실 색). 청산가만 실선이고 나머지는 점선이다.
const LINE_STYLES = {
    entry: { light: '#2563eb', dark: '#3b82f6' },
    liquidation: { light: '#c2410c', dark: '#d97706', solid: true },
    takeProfit: { light: '#0f8f83', dark: '#14a38f' },
    stopLoss: { light: '#dc2626', dark: '#ef4444' },
};

// market 종목의 캔들 차트. lines는 [{ label, price, tone }]이고 price가 null인 선은 그리지 않는다.
const PriceChart = ({ market, lines }) => {
    const { theme } = useContext(ThemeContext);
    const [chart, setChart] = useState(null);
    const [timeframe, setTimeframe] = useState(DEFAULT_TIMEFRAME);
    const themeRef = useRef(theme);
    themeRef.current = theme;

    const { upbitCode, priceDecimals } = market;

    // 차트 생성, 캔들 조회, 실시간 체결 구독. 종목이나 시간 단위가 바뀌면 통째로 다시 만든다.
    useEffect(() => {
        const chartInstance = init(CHART_ELEMENT_ID, { styles: themeRef.current });
        // 가격은 종목의 소수 자릿수로, 거래량은 분봉에서도 보이도록 소수 4자리까지 표시한다.
        chartInstance.setPriceVolumePrecision(priceDecimals, 4);
        setChart(chartInstance);
        let disposed = false;

        fetchCandles(upbitCode, timeframe)
            .then((candles) => {
                if (disposed) return;
                chartInstance.applyNewData(candles, candles.length === CANDLE_PAGE_SIZE);
                // 캔들이 들어왔으니 가격선이 보이도록 축 범위를 맞춘다.
                refreshPriceLineRange(chartInstance);
            })
            .catch((error) => console.error('차트 데이터 오류:', error));

        // 차트를 왼쪽 끝까지 넘기면 그보다 이전 캔들을 이어서 불러온다.
        chartInstance.setLoadDataCallback(async ({ type, data, callback }) => {
            if (type !== LoadDataType.Forward || !data) {
                callback([], false);
                return;
            }
            try {
                const older = await fetchCandles(upbitCode, timeframe, data.timestamp);
                if (!disposed) callback(older, older.length === CANDLE_PAGE_SIZE);
            } catch (error) {
                console.error('추가 차트 데이터 오류:', error);
                if (!disposed) callback([], false);
            }
        });

        const tradeSocket = subscribeUpbit('trade', upbitCode, (trade) => {
            // 구독 직후에 오는 스냅샷은 이미 캔들에 들어 있는 체결이라 건너뛴다.
            if (disposed || trade.stream_type === 'SNAPSHOT') return;

            const dataList = chartInstance.getDataList();
            if (dataList.length === 0) return;
            const candle = mergeTrade(
                dataList[dataList.length - 1],
                { timestamp: trade.trade_timestamp, price: trade.trade_price, volume: trade.trade_volume },
                timeframe
            );
            if (!candle) return;
            chartInstance.updateData(candle);
            refreshPriceLineRange(chartInstance);
        });

        // 창 크기나 화면 배치가 바뀌면 차트도 그 크기에 맞춘다.
        const element = document.getElementById(CHART_ELEMENT_ID);
        const resizeObserver = new ResizeObserver(() => chartInstance.resize());
        resizeObserver.observe(element);

        return () => {
            disposed = true;
            resizeObserver.disconnect();
            tradeSocket.close();
            dispose(CHART_ELEMENT_ID);
        };
    }, [timeframe, upbitCode, priceDecimals]);

    useEffect(() => {
        if (chart) chart.setStyles(theme);
    }, [chart, theme]);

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
                <div className="timeframe-selector" role="group" aria-label="차트 시간 단위">
                    {TIMEFRAMES.map(({ unit, label }) => (
                        <button
                            key={unit}
                            className={timeframe === unit ? 'active' : ''}
                            aria-pressed={timeframe === unit}
                            onClick={() => setTimeframe(unit)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            <div id={CHART_ELEMENT_ID} className="kline-chart"></div>
        </div>
    );
};

// 시세가 바뀔 때마다 다시 그리지 않도록 종목이나 lines가 바뀔 때만 렌더링한다.
export default React.memo(PriceChart);
