import React, { useEffect, useState } from 'react';
import { fetchTradeStats } from '../api/trading';
import { CURRENCY_NAME, formatWin, profitClass, withSign } from '../format';
import ProfitChart from './ProfitChart';
import './TradeStats.css';

const PERIODS = [7, 30, 90];
const DEFAULT_DAYS = 30;

const signedWin = (value) => withSign(value, formatWin(value));

// 요약 카드. 손익 금액만 수익/손실 색을 입힌다.
const toTiles = (summary) => [
    { label: '실현 손익', value: signedWin(summary.realizedProfit), tone: profitClass(summary.realizedProfit) },
    {
        label: '승률',
        value: `${Number(summary.winRate).toFixed(2)}%`,
        sub: `${summary.winCount}승 ${summary.lossCount}패 (손익 0은 제외)`,
    },
    {
        label: '종료 횟수',
        value: `${Number(summary.closedCount).toLocaleString('ko-KR')}건`,
        sub: `강제 청산 ${Number(summary.liquidationCount).toLocaleString('ko-KR')}건 포함`,
    },
    { label: '평균 손익', value: signedWin(summary.averageProfit), tone: profitClass(summary.averageProfit) },
    { label: '최대 수익', value: signedWin(summary.bestProfit), tone: profitClass(summary.bestProfit) },
    { label: '최대 손실', value: signedWin(summary.worstProfit), tone: profitClass(summary.worstProfit) },
];

// 거래 통계: 기간(7/30/90일)별 요약 카드와 누적 실현 손익 그래프. 로그인한 사용자에게만 보여 준다.
const TradeStats = () => {
    const [days, setDays] = useState(DEFAULT_DAYS);
    const [retryCount, setRetryCount] = useState(0);
    const [showTable, setShowTable] = useState(false);
    const [stats, setStats] = useState({ status: 'loading', data: null, message: '' });

    useEffect(() => {
        let cancelled = false;
        setStats((prev) => ({ ...prev, status: 'loading' }));

        fetchTradeStats(days)
            .then((data) => {
                if (!cancelled) setStats({ status: 'ready', data, message: '' });
            })
            .catch((error) => {
                if (cancelled) return;
                console.error('거래 통계 조회 오류:', error);
                setStats({
                    status: 'error',
                    data: null,
                    message: error.status
                        ? error.message
                        : '거래 통계를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.',
                });
            });

        return () => {
            cancelled = true;
        };
    }, [days, retryCount]);

    const { data } = stats;
    const isLoading = stats.status === 'loading';

    const renderBody = () => {
        if (stats.status === 'error') {
            return (
                <div className="history-state" role="alert">
                    <p>{stats.message}</p>
                    <button className="history-action" onClick={() => setRetryCount((count) => count + 1)}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (!data) return <div className="history-state">거래 통계를 불러오는 중입니다...</div>;

        const hasTrades = Number(data.summary.closedCount) > 0;
        // 기간을 바꿔 다시 조회하는 동안에는 이전 내용을 흐리게 남겨 화면이 출렁이지 않게 한다.
        return (
            <div className={isLoading ? 'stats-body is-loading' : 'stats-body'} aria-busy={isLoading}>
                <dl className="stat-tiles">
                    {toTiles(data.summary).map((tile) => (
                        <div key={tile.label} className="stat-tile">
                            <dt>{tile.label}</dt>
                            <dd className={tile.tone || ''}>{tile.value}</dd>
                            {tile.sub && <dd className="stat-tile-sub">{tile.sub}</dd>}
                        </div>
                    ))}
                </dl>

                <div className="stats-chart-card viz-root">
                    <div className="stats-chart-header">
                        <h4>
                            누적 실현 손익 <span className="stats-chart-unit">({CURRENCY_NAME})</span>
                        </h4>
                        {hasTrades && (
                            <button className="stats-view-toggle" onClick={() => setShowTable((value) => !value)}>
                                {showTable ? '그래프로 보기' : '표로 보기'}
                            </button>
                        )}
                    </div>
                    {!hasTrades && <p className="history-state">이 기간에 종료된 포지션이 없습니다.</p>}
                    {hasTrades && !showTable && <ProfitChart daily={data.daily} />}
                    {hasTrades && showTable && (
                        <div className="stats-table-wrap">
                            <table className="history-table">
                                <thead>
                                    <tr>
                                        <th className="col-text">날짜</th>
                                        <th>실현 손익</th>
                                        <th>누적 실현 손익</th>
                                        <th>종료 수</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {[...data.daily].reverse().map((day) => (
                                        <tr key={day.date}>
                                            <td className="col-text">{day.date.replace(/-/g, '.')}</td>
                                            <td className={profitClass(day.realizedProfit)}>{signedWin(day.realizedProfit)}</td>
                                            <td className={profitClass(day.cumulativeProfit)}>{signedWin(day.cumulativeProfit)}</td>
                                            <td>{Number(day.closedCount).toLocaleString('ko-KR')}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <section className="trade-stats" aria-label="거래 통계">
            <h3 className="history-section-title">거래 통계</h3>
            <div className="stats-filter">
                <div className="stats-period" role="group" aria-label="통계 기간">
                    {PERIODS.map((period) => (
                        <button
                            key={period}
                            className={days === period ? 'active' : ''}
                            aria-pressed={days === period}
                            onClick={() => setDays(period)}
                        >
                            {period}일
                        </button>
                    ))}
                </div>
                <span className="stats-filter-note">오늘을 포함한 최근 {days}일 (한국 시간 기준)</span>
            </div>
            {renderBody()}
        </section>
    );
};

export default TradeStats;
