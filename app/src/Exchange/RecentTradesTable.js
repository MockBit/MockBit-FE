import React from 'react';
import { Link } from 'react-router-dom';
import { EMPTY, formatBtc, formatDateTime, formatNumber, formatWon, hasValue, profitClass, withSign } from '../format';
import { positionClass, positionLabel, tradeSideLabel, tradeTypeLabel } from '../History/tradeFormat';

// 내 최근 체결 기록(최신 10건). 전체는 투자내역 화면에서 본다.
const RecentTradesTable = ({ trades }) => {
    if (trades.length === 0) return <p className="account-empty">아직 체결된 매매 기록이 없습니다.</p>;

    return (
        <>
            <div className="account-table-wrap">
                <table className="account-table">
                    <thead>
                        <tr>
                            <th className="col-text">체결 시각</th>
                            <th className="col-text">구분</th>
                            <th className="col-text">포지션</th>
                            <th className="col-text">유형</th>
                            <th>체결가</th>
                            <th>수량(BTC)</th>
                            <th>실현 손익</th>
                        </tr>
                    </thead>
                    <tbody>
                        {trades.map((trade) => (
                            <tr key={trade.id}>
                                <td className="col-text">{formatDateTime(trade.executedAt)}</td>
                                <td className="col-text">{tradeSideLabel(trade)}</td>
                                <td className={`col-text ${positionClass(trade.position)}`}>{positionLabel(trade.position)}</td>
                                <td className="col-text">{tradeTypeLabel(trade)}</td>
                                <td>{formatNumber(trade.price)}</td>
                                <td>{formatBtc(trade.btcAmount)}</td>
                                <td className={hasValue(trade.realizedProfit) ? profitClass(trade.realizedProfit) : ''}>
                                    {hasValue(trade.realizedProfit)
                                        ? withSign(trade.realizedProfit, formatWon(trade.realizedProfit))
                                        : EMPTY}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <Link to="/history" className="account-more">전체 내역 보기</Link>
        </>
    );
};

export default RecentTradesTable;
