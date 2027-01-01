import React, { useState } from 'react';
import { useMarkets } from '../Market/MarketContext';
import { EMPTY, formatDateTime, formatPrice, formatQuantityWithUnit, formatWin, hasValue } from '../format';
import { positionClass, positionLabel } from '../History/tradeFormat';

const ORDER_SIDE_LABELS = { BUY: '진입', SELL: '종료' };

const isCloseOrder = (order) => order.sellOrBuy === 'SELL';

// 진입 주문은 주문 금액(증거금), 종료 주문은 수량으로 낸다.
// 종료 주문에도 orderPrice(수량 × 주문가)가 오므로, 종료면 수량을 먼저 쓴다.
const orderSize = (order, market) => {
    const quantity = hasValue(order.quantity) ? formatQuantityWithUnit(order.quantity, market) : null;
    const amount = hasValue(order.orderPrice) && Number(order.orderPrice) > 0 ? formatWin(order.orderPrice) : null;
    const [first, second] = isCloseOrder(order) ? [quantity, amount] : [amount, quantity];
    return first || second || EMPTY;
};

// 종료 주문의 leverage는 항상 1이라 의미가 없어 표시하지 않는다.
const orderLeverage = (order) => (!isCloseOrder(order) && hasValue(order.leverage) ? `${order.leverage}x` : EMPTY);

// 미체결 지정가 주문 목록. 취소는 한 번 더 확인한 뒤에 요청한다.
// 종목이 둘 이상이면 종목 열을 보여 준다.
const OpenOrdersTable = ({ orders, onCancel }) => {
    const { markets, getMarket } = useMarkets();
    const [confirmingId, setConfirmingId] = useState(null);
    const showSymbol = markets.length > 1;

    if (orders.length === 0) return <p className="account-empty">미체결 주문이 없습니다.</p>;

    return (
        <div className="account-table-wrap">
            <table className="account-table">
                <thead>
                    <tr>
                        <th className="col-text">주문 시각</th>
                        {showSymbol && <th className="col-text">종목</th>}
                        <th className="col-text">구분</th>
                        <th className="col-text">포지션</th>
                        <th>주문가</th>
                        <th>주문 금액 / 수량</th>
                        <th>레버리지</th>
                        <th className="col-text">취소</th>
                    </tr>
                </thead>
                <tbody>
                    {orders.map((order) => {
                        const market = getMarket(order.symbol);
                        return (
                            <tr key={order.id}>
                                <td className="col-text">{formatDateTime(order.orderedAt)}</td>
                                {showSymbol && <td className="col-text">{market.symbol}</td>}
                                <td className="col-text">{ORDER_SIDE_LABELS[order.sellOrBuy] || EMPTY}</td>
                                <td className={`col-text ${positionClass(order.position)}`}>
                                    {positionLabel(order.position)}
                                </td>
                                <td>{formatPrice(order.price, market)}</td>
                                <td>{orderSize(order, market)}</td>
                                <td>{orderLeverage(order)}</td>
                                <td className="col-text">
                                    {confirmingId === order.id ? (
                                        <div className="row-actions">
                                            <button
                                                className="danger"
                                                onClick={() => {
                                                    setConfirmingId(null);
                                                    onCancel(order.id);
                                                }}
                                            >
                                                취소 확인
                                            </button>
                                            <button onClick={() => setConfirmingId(null)}>아니오</button>
                                        </div>
                                    ) : (
                                        <div className="row-actions">
                                            <button onClick={() => setConfirmingId(order.id)}>주문 취소</button>
                                        </div>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export default OpenOrdersTable;
