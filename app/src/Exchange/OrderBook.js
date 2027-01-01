import React, { useEffect, useState } from 'react';
import { CURRENCY_CODE, EMPTY, formatPrice, profitClass } from '../format';
import { subscribeUpbit } from './upbit';

// 한쪽에 보여 주는 호가 단계 수. 화면이 좁으면 CSS가 현재가에 가까운 단계만 남긴다.
const LEVELS = 10;
// 호가는 초당 여러 번 오므로 화면에는 이 간격으로만 반영한다.
const UPDATE_INTERVAL_MS = 300;
const SIZE_DECIMALS = 3;

// 업비트 orderbook 메시지를 { asks, bids }로 바꾼다. 둘 다 현재가에 가까운 단계부터 [{ price, size }].
const toBook = (message) => {
    const units = (message.orderbook_units || []).slice(0, LEVELS);
    return {
        asks: units.map((unit) => ({ price: unit.ask_price, size: unit.ask_size })),
        bids: units.map((unit) => ({ price: unit.bid_price, size: unit.bid_size })),
    };
};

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

// market 종목의 호가창. 업비트 호가(매도·매수 각 LEVELS단계)를 보여 주고, 행을 누르면 onPickPrice(가격)를 부른다.
// ticker는 거래 화면의 시세({ price, changeRate })이며 가운데에 현재가로 보여 준다.
const OrderBook = ({ market, ticker, onPickPrice }) => {
    const [book, setBook] = useState(null);

    useEffect(() => {
        setBook(null);
        let latest = null;
        let timer = null;
        const socket = subscribeUpbit('orderbook', market.upbitCode, (message) => {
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
    }, [market.upbitCode]);

    // 잔량 막대는 보이는 단계 중 가장 큰 잔량을 100%로 잡는다.
    const maxSize = book ? Math.max(...book.asks.concat(book.bids).map((level) => level.size), 0) || 1 : 1;

    return (
        <div className="orderbook">
            <div className="orderbook-title">
                <strong>호가</strong>
                <span>가격을 누르면 지정가에 입력됩니다</span>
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
