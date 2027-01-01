import React from 'react';
import { Link } from 'react-router-dom';
import { useMarkets } from '../Market/MarketContext';
import { EMPTY, formatDateTime, formatPrice, formatQuantity, formatWin, hasValue, profitClass, withSign } from '../format';
import { positionClass, positionLabel, tradeSideClass, tradeSideLabel, tradeTypeLabel } from '../History/tradeFormat';

// 내 최근 체결 기록(최신 10건). 전체는 투자내역 화면에서 본다.
// 종목이 하나면 수량 열 제목에 단위를 적고, 둘 이상이면 종목 열을 따로 보여 준다.
const RecentTradesTable = ({ trades }) => {
    const { markets, getMarket } = useMarkets();
    const showSymbol = markets.length > 1;

    if (trades.length === 0) return <p className="account-empty">아직 체결된 매매 기록이 없습니다.</p>;

    return (
        <>
            <div className="account-table-wrap">
                <table className="account-table">
                    <thead>
                        <tr>
                            <th className="col-text">체결 시각</th>
                            {showSymbol && <th className="col-text">종목</th>}
                            <th className="col-text">구분</th>
                            <th className="col-text">포지션</th>
                            <th className="col-text">유형</th>
                            <th>체결가</th>
                            <th>{showSymbol ? '수량' : `수량(${markets[0].symbol})`}</th>
                            <th>실현 손익</th>
                        </tr>
                    </thead>
                    <tbody>
                        {trades.map((trade) => {
                            const market = getMarket(trade.symbol);
                            return (
                                <tr key={trade.id}>
                                    <td className="col-text">{formatDateTime(trade.executedAt)}</td>
                                    {showSymbol && <td className="col-text">{market.symbol}</td>}
                                    <td className={`col-text ${tradeSideClass(trade)}`}>{tradeSideLabel(trade)}</td>
                                    <td className={`col-text ${positionClass(trade.position)}`}>
                                        {positionLabel(trade.position)}
                                    </td>
                                    <td className="col-text">{tradeTypeLabel(trade)}</td>
                                    <td>{formatPrice(trade.price, market)}</td>
                                    <td>{formatQuantity(trade.quantity, market)}</td>
                                    <td className={hasValue(trade.realizedProfit) ? profitClass(trade.realizedProfit) : ''}>
                                        {hasValue(trade.realizedProfit)
                                            ? withSign(trade.realizedProfit, formatWin(trade.realizedProfit))
                                            : EMPTY}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <Link to="/history" className="account-more">전체 내역 보기</Link>
        </>
    );
};

export default RecentTradesTable;
