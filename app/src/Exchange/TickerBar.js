import React from 'react';
import { CURRENCY_CODE, CURRENCY_NAME, EMPTY, formatPrice, profitClass, withSign } from '../format';

// 24시간 거래대금을 "1조 2,345억 윈" 꼴로 줄여 쓴다.
const formatTradeValue = (value) => {
    if (!Number.isFinite(value)) return EMPTY;
    const eok = Math.round(value / 1e8);
    const jo = Math.floor(eok / 10000);
    const rest = eok % 10000;
    if (jo > 0) return `${jo.toLocaleString('ko-KR')}조 ${rest.toLocaleString('ko-KR')}억 ${CURRENCY_NAME}`;
    return `${eok.toLocaleString('ko-KR')}억 ${CURRENCY_NAME}`;
};

const TickerItem = ({ label, value, className = '' }) => (
    <div className="ticker-item">
        <span className="ticker-label">{label}</span>
        <span className={`ticker-value ${className}`}>{value}</span>
    </div>
);

// market 종목의 상단 시세 바. 값은 서버가 주는 시세(ticker) 그대로다 (전일 대비는 전일 종가 기준, 고가·저가는 당일 기준).
const TickerBar = ({ market, ticker }) => {
    const tone = ticker ? profitClass(ticker.changeRate) : '';
    const change = ticker
        ? `${withSign(ticker.changeRate, `${(ticker.changeRate * 100).toFixed(2)}%`)} (${withSign(
              ticker.changePrice,
              formatPrice(ticker.changePrice, market)
          )})`
        : EMPTY;

    return (
        <div className="ticker-bar exchange-panel">
            <div className="ticker-symbol">
                <strong>
                    {market.symbol}/{CURRENCY_CODE}
                </strong>
                <span>{market.name} 모의 선물</span>
            </div>
            <div className={`ticker-price ${tone}`} aria-label="현재가">
                {ticker ? formatPrice(ticker.price, market) : EMPTY}
            </div>
            <TickerItem label="전일 대비" value={change} className={tone} />
            <TickerItem label="고가(당일)" value={ticker ? formatPrice(ticker.high, market) : EMPTY} />
            <TickerItem label="저가(당일)" value={ticker ? formatPrice(ticker.low, market) : EMPTY} />
            <TickerItem label="거래대금(24시간)" value={ticker ? formatTradeValue(ticker.tradeValue24h) : EMPTY} />
        </div>
    );
};

export default TickerBar;
