import React, { useState } from 'react';
import { EMPTY, formatBtc, formatDateTime, formatNumber, formatWon, hasValue } from '../format';
import { positionClass, positionLabel } from '../History/tradeFormat';

const ORDER_SIDE_LABELS = { BUY: '진입', SELL: '청산' };

// 진입 주문은 주문 금액(증거금), 청산 주문은 수량으로 낸다.
const orderSize = (order) => {
    if (hasValue(order.orderPrice) && Number(order.orderPrice) > 0) return formatWon(order.orderPrice);
    if (hasValue(order.btcAmount)) return `${formatBtc(order.btcAmount)} BTC`;
    return EMPTY;
};

// 미체결 지정가 주문 목록. 취소는 한 번 더 확인한 뒤에 요청한다.
const OpenOrdersTable = ({ orders, onCancel }) => {
    const [confirmingId, setConfirmingId] = useState(null);

    if (orders.length === 0) return <p className="account-empty">미체결 주문이 없습니다.</p>;

    return (
        <div className="account-table-wrap">
            <table className="account-table">
                <thead>
                    <tr>
                        <th className="col-text">주문 시각</th>
                        <th className="col-text">구분</th>
                        <th className="col-text">포지션</th>
                        <th>주문가</th>
                        <th>주문 금액 / 수량</th>
                        <th>레버리지</th>
                        <th className="col-text">취소</th>
                    </tr>
                </thead>
                <tbody>
                    {orders.map((order) => (
                        <tr key={order.id}>
                            <td className="col-text">{formatDateTime(order.orderedAt)}</td>
                            <td className="col-text">{ORDER_SIDE_LABELS[order.sellOrBuy] || EMPTY}</td>
                            <td className={`col-text ${positionClass(order.position)}`}>{positionLabel(order.position)}</td>
                            <td>{formatNumber(order.price)}</td>
                            <td>{orderSize(order)}</td>
                            <td>{hasValue(order.leverage) ? `${order.leverage}x` : EMPTY}</td>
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
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default OpenOrdersTable;
