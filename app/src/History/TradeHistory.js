import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import { request } from '../api/client';
import { EMPTY, formatBtc, formatDateTime, formatWon, hasValue, profitClass, withSign } from '../format';
import { positionClass, positionLabel, tradeSideLabel, tradeTypeLabel } from './tradeFormat';
import TradeStats from './TradeStats';
import './TradeHistory.css';

const PAGE_SIZE = 20;

const initialHistory = {
    status: 'loading',
    trades: [],
    totalElements: 0,
    totalPages: 0,
    hasNext: false,
    message: '',
};

const TradeHistory = () => {
    const { isLoggedIn, authChecked } = useContext(AuthContext);
    const [page, setPage] = useState(0);
    const [retryCount, setRetryCount] = useState(0);
    const [history, setHistory] = useState(initialHistory);

    useEffect(() => {
        // 로그인 여부를 확인하기 전이거나 비로그인이면 조회하지 않는다.
        if (!authChecked || !isLoggedIn) return undefined;

        let cancelled = false;
        setHistory((prev) => ({ ...prev, status: 'loading' }));

        request(`/api/orders/history?page=${page}&size=${PAGE_SIZE}`)
            .then((data) => {
                if (cancelled) return;
                setHistory({
                    status: 'ready',
                    trades: (data && data.trades) || [],
                    totalElements: (data && data.totalElements) || 0,
                    totalPages: (data && data.totalPages) || 0,
                    hasNext: Boolean(data && data.hasNext),
                    message: '',
                });
            })
            .catch((error) => {
                if (cancelled) return;
                console.error('매매기록 조회 오류:', error);
                setHistory({
                    ...initialHistory,
                    // 로그인이 만료된 경우(401)에는 오류 대신 로그인 안내를 보여 준다.
                    status: error.status === 401 ? 'unauthorized' : 'error',
                    // 서버가 응답한 오류면 그 메시지를, 연결 실패면 안내 문구를 보여 준다.
                    message: error.status
                        ? error.message
                        : '매매기록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.',
                });
            });

        return () => {
            cancelled = true;
        };
    }, [authChecked, isLoggedIn, page, retryCount]);

    const isLoading = history.status === 'loading';
    const needsLogin = authChecked && (!isLoggedIn || history.status === 'unauthorized');
    const showPagination = !needsLogin && history.status !== 'error' && history.totalPages > 0;

    // 이 기능 이전에 체결된 기록은 일부 값이 null(또는 "NONE")이라 그때는 "-"를 보여 준다.
    // 손익 색상과 부호는 거래소·랭킹 화면과 같은 규칙을 쓴다 (0 이상이면 수익 색).
    const renderProfit = (value) =>
        hasValue(value) ? <td className={profitClass(value)}>{withSign(value, formatWon(value))}</td> : <td>{EMPTY}</td>;

    const renderBody = () => {
        if (needsLogin) {
            return (
                <div className="history-state">
                    <p>로그인 후 매매기록을 확인할 수 있습니다.</p>
                    <Link to="/login" className="history-action">로그인하기</Link>
                </div>
            );
        }
        // 페이지를 넘겨 다시 조회하는 동안에는 이전 표를 흐리게 남겨 화면이 출렁이지 않게 한다.
        if (!authChecked || (isLoading && history.trades.length === 0)) {
            return <div className="history-state">매매기록을 불러오는 중입니다...</div>;
        }
        if (history.status === 'error') {
            return (
                <div className="history-state" role="alert">
                    <p>{history.message}</p>
                    <button className="history-action" onClick={() => setRetryCount((count) => count + 1)}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (history.trades.length === 0) {
            return <div className="history-state">아직 체결된 매매 기록이 없습니다.</div>;
        }

        return (
            <table className={`history-table ${isLoading ? 'is-loading' : ''}`} aria-busy={isLoading}>
                <thead>
                    <tr>
                        <th className="col-text">체결 시각</th>
                        <th className="col-text">구분</th>
                        <th className="col-text">포지션</th>
                        <th className="col-text">유형</th>
                        <th>체결가</th>
                        <th>수량(BTC)</th>
                        <th>증거금</th>
                        <th>레버리지</th>
                        <th>실현 손익</th>
                    </tr>
                </thead>
                <tbody>
                    {history.trades.map((trade) => (
                        <tr key={trade.id}>
                            <td className="col-text">{formatDateTime(trade.executedAt)}</td>
                            <td className="col-text">{tradeSideLabel(trade)}</td>
                            <td className={`col-text ${positionClass(trade.position)}`}>{positionLabel(trade.position)}</td>
                            <td className="col-text">{tradeTypeLabel(trade)}</td>
                            <td>{formatWon(trade.price)}</td>
                            <td>{formatBtc(trade.btcAmount)}</td>
                            <td>{formatWon(trade.margin)}</td>
                            <td>{hasValue(trade.leverage) ? `${trade.leverage}x` : EMPTY}</td>
                            {renderProfit(trade.realizedProfit)}
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    };

    return (
        <div className="history-page">
            <h2 className="history-title">투자내역</h2>
            <p className="history-note">
                실현 손익은 매도·강제 청산·익절·손절로 확정된 금액이며, 진입 기록에는 표시되지 않습니다. 시각은 한국
                시간 기준입니다.
            </p>

            {authChecked && !needsLogin && <TradeStats />}

            <h3 className="history-section-title">매매 기록</h3>
            <div className="history-table-wrap">{renderBody()}</div>

            {showPagination && (
                <div className="history-pagination">
                    <button
                        className="history-page-button"
                        onClick={() => setPage((current) => Math.max(0, current - 1))}
                        disabled={isLoading || page === 0}
                    >
                        이전
                    </button>
                    <span className="history-page-info">
                        {page + 1} / {history.totalPages} 페이지
                        <span className="history-total">전체 {history.totalElements.toLocaleString()}건</span>
                    </span>
                    <button
                        className="history-page-button"
                        onClick={() => setPage((current) => current + 1)}
                        disabled={isLoading || !history.hasNext}
                    >
                        다음
                    </button>
                </div>
            )}
        </div>
    );
};

export default TradeHistory;
