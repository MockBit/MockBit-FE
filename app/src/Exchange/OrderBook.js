import React, { useEffect, useState } from 'react';
import { CURRENCY_CODE, EMPTY, formatPrice, profitClass } from '../format';
import { subscribeMarket } from './marketSocket';
import { priceStepOf } from './tradingMath';

// 한쪽에 보여 주는 호가 단계 수. 화면이 좁으면 CSS가 현재가에 가까운 단계만 남긴다.
const LEVELS = 10;
// 호가는 초당 여러 번 오므로 화면에는 이 간격으로만 반영한다.
const UPDATE_INTERVAL_MS = 300;
const SIZE_DECIMALS = 3;

const toLevels = (levels) =>
    (Array.isArray(levels) ? levels : []).slice(0, LEVELS).map((level) => ({ price: level.price, size: level.size }));

// 서버의 orderbook 메시지를 { asks, bids }로 바꾼다. 둘 다 현재가에 가까운 단계부터 [{ price, size }]이고,
// 서버가 준 단계 가운데 LEVELS단계까지만 쓴다.
const toBook = (message) => ({ asks: toLevels(message.asks), bids: toLevels(message.bids) });

const BookSide = ({ side, label, levels, maxSize, market, onPickPrice }) => (
    <div className={`orderbook-side ${side}`} role="group" aria-label={label}>
        <div className="orderbook-columns" aria-hidden="true">
            <span>가격({CURRENCY_CODE})</span>
            <span>수량({market.symbol})</span>
        </div>
        <div className="orderbook-rows">
            {levels.map((level) => (
                <button
                    key={level.price}
                    type="button"
                    className="orderbook-row"
                    onClick={() => onPickPrice(level.price)}
                >
                    <span
                        className="orderbook-bar"
                        style={{ width: `${(level.size / maxSize) * 100}%` }}
                        aria-hidden="true"
                    />
                    <span className="orderbook-price">{formatPrice(level.price, market)}</span>
                    <span className="orderbook-size">{level.size.toFixed(SIZE_DECIMALS)}</span>
                </button>
            ))}
        </div>
    </div>
);

// market 종목의 호가창. 서버가 주는 호가(매도·매수 각 LEVELS단계)를 보여 주고, 행을 누르면 onPickPrice(가격)를 부른다.
// ticker는 거래 화면의 시세({ price, changeRate })이며 가운데에 현재가로 보여 준다.
// pickTarget은 고른 가격이 들어갈 칸의 이름("주문 가격", "종료 가격")이고, 넣을 곳이 없으면 null이다.
// 호가의 가격 간격(가격 단위)이 바뀌면 onPriceStep(단위)을 부른다. 호가를 받기 전에는 null이다.
const OrderBook = ({ market, ticker, pickTarget, onPickPrice, onPriceStep }) => {
    const [book, setBook] = useState(null);

    useEffect(() => {
        setBook(null);
        let latest = null;
        let timer = null;
        const socket = subscribeMarket(market.symbol, 'orderbook', (message) => {
            latest = message;
            if (timer !== null) return;
            timer = setTimeout(() => {
                timer = null;
                setBook(toBook(latest));
            }, UPDATE_INTERVAL_MS);
        });
        return () => {
            socket.close();
            clearTimeout(timer);
        };
    }, [market.symbol]);

    const priceStep = book
        ? priceStepOf(
              book.asks.concat(book.bids).map((level) => level.price),
              market.priceDecimals
          )
        : null;
    useEffect(() => {
        onPriceStep(priceStep);
    }, [priceStep, onPriceStep]);

    // 잔량 막대는 보이는 단계 중 가장 큰 잔량을 100%로 잡는다.
    const maxSize = book ? Math.max(...book.asks.concat(book.bids).map((level) => level.size), 0) || 1 : 1;

    return (
        <div className="orderbook">
            <div className="orderbook-title">
                <strong>호가</strong>
                {pickTarget && <span>누르면 {pickTarget}에 입력됩니다</span>}
            </div>
            {book ? (
                <div className="orderbook-body">
                    <BookSide
                        side="asks"
                        label="매도 호가"
                        levels={book.asks}
                        maxSize={maxSize}
                        market={market}
                        onPickPrice={onPickPrice}
                    />
                    <div className="orderbook-mid">
                        <strong className={ticker ? profitClass(ticker.changeRate) : ''}>
                            {ticker ? formatPrice(ticker.price, market) : EMPTY}
                        </strong>
                        <span>현재가</span>
                    </div>
                    <BookSide
                        side="bids"
                        label="매수 호가"
                        levels={book.bids}
                        maxSize={maxSize}
                        market={market}
                        onPickPrice={onPickPrice}
                    />
                </div>
            ) : (
                <p className="orderbook-loading">호가를 불러오는 중입니다...</p>
            )}
        </div>
    );
};

export default OrderBook;
