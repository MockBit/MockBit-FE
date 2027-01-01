import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { errorText } from '../Community/errorText';
import { formatFullTime } from '../Community/timeFormat';
import { fetchAdminStats } from '../api/admin';
import DailyCountChart from './DailyCountChart';
import '../History/TradeHistory.css';
import '../History/TradeStats.css';

// 고를 수 있는 기간(일). 서버는 7~90을 받는다.
const PERIODS = [7, 30, 90];
const DEFAULT_DAYS = 30;

// 일별 추이로 볼 수 있는 값. key는 daily 항목의 이름.
const METRICS = [
    { key: 'visitors', label: '방문자', unit: '명' },
    { key: 'newUsers', label: '신규 가입', unit: '명' },
    { key: 'posts', label: '글', unit: '개' },
    { key: 'comments', label: '댓글', unit: '개' },
    { key: 'trades', label: '체결', unit: '건' },
];

const count = (value, unit) => `${Number(value).toLocaleString('ko-KR')}${unit}`;

// 요약 카드. to가 있으면 그 화면으로 가는 링크를 붙인다.
const toTiles = (summary) => [
    { label: '가입자', value: count(summary.totalUsers, '명'), sub: `오늘 신규 ${count(summary.newUsersToday, '명')}` },
    {
        label: '오늘 방문자',
        value: count(summary.visitorsToday, '명'),
        sub: `7일 ${count(summary.visitors7d, '명')} · 30일 ${count(summary.visitors30d, '명')}`,
    },
    { label: '글', value: count(summary.totalPosts, '개'), sub: `오늘 ${count(summary.postsToday, '개')}` },
    { label: '댓글', value: count(summary.totalComments, '개'), sub: `오늘 ${count(summary.commentsToday, '개')}` },
    { label: '체결', value: count(summary.totalTrades, '건'), sub: `오늘 ${count(summary.tradesToday, '건')}` },
    { label: '대기 신고', value: count(summary.pendingReports, '건'), to: '/admin', linkLabel: '신고 보기' },
    { label: '정지 중', value: count(summary.activeSuspensions, '명'), to: '/admin?tab=suspensions', linkLabel: '정지 보기' },
];

// 이용 통계: 요약 카드와 일별 추이(그래프, 표). 기간은 주소의 ?days=로 고른다.
const StatsPanel = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const requested = Number(searchParams.get('days'));
    const days = PERIODS.includes(requested) ? requested : DEFAULT_DAYS;

    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [retryCount, setRetryCount] = useState(0);
    const [metricKey, setMetricKey] = useState(METRICS[0].key);

    // 기간을 바꾸는 동안에는 보던 값을 흐리게 남겨 두고, 새 값이 오면 바꾼다.
    useEffect(() => {
        let cancelled = false;
        setIsLoading(true);
        setError(null);
        fetchAdminStats(days)
            .then((result) => {
                if (!cancelled) setData(result);
            })
            .catch((failure) => {
                console.error('이용 통계 조회 오류:', failure);
                if (!cancelled) setError(failure);
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [days, retryCount]);

    const renderBody = () => {
        if (error) {
            return (
                <div className="community-state" role="alert">
                    <p>{errorText(error)}</p>
                    <button type="button" className="community-button ghost" onClick={() => setRetryCount((value) => value + 1)}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (!data) return <div className="community-state">이용 통계를 불러오는 중입니다...</div>;

        const metric = METRICS.find((item) => item.key === metricKey);
        const hasValues = data.daily.some((day) => Number(day[metric.key]) > 0);
        // 표는 최근 날짜부터 보여 준다.
        const rows = [...data.daily].reverse();

        return (
            <div className={isLoading ? 'stats-body is-loading' : 'stats-body'} aria-busy={isLoading}>
                <dl className="stat-tiles">
                    {toTiles(data.summary).map((tile) => (
                        <div key={tile.label} className="stat-tile">
                            <dt>{tile.label}</dt>
                            <dd>{tile.value}</dd>
                            {tile.sub && <dd className="stat-tile-sub">{tile.sub}</dd>}
                            {tile.to && (
                                <dd className="stat-tile-sub">
                                    <Link to={tile.to} className="admin-link">
                                        {tile.linkLabel}
                                    </Link>
                                </dd>
                            )}
                        </div>
                    ))}
                </dl>

                <div className="stats-chart-card viz-root">
                    <div className="stats-chart-header admin-chart-header">
                        <h4>
                            일별 {metric.label} <span className="stats-chart-unit">({metric.unit})</span>
                        </h4>
                        <div className="community-segment" role="group" aria-label="그래프로 볼 값">
                            {METRICS.map((item) => (
                                <button
                                    key={item.key}
                                    type="button"
                                    aria-pressed={item.key === metricKey}
                                    className={item.key === metricKey ? 'active' : ''}
                                    onClick={() => setMetricKey(item.key)}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    {hasValues ? (
                        <DailyCountChart daily={data.daily} metric={metric} />
                    ) : (
                        <p className="community-state">이 기간에 기록된 {metric.label} 값이 없습니다.</p>
                    )}
                </div>

                <div className="history-table-wrap stats-table-wrap admin-stats-table">
                    <table className="history-table">
                        <caption className="admin-visually-hidden">일별 이용 통계 (최근 날짜부터)</caption>
                        <thead>
                            <tr>
                                <th className="col-text" scope="col">날짜</th>
                                {METRICS.map((item) => (
                                    <th key={item.key} scope="col">
                                        {item.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((day) => (
                                <tr key={day.date}>
                                    <td className="col-text">{day.date.replace(/-/g, '.')}</td>
                                    {METRICS.map((item) => (
                                        <td key={item.key}>{Number(day[item.key]).toLocaleString('ko-KR')}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <p className="admin-hint admin-stats-note">
                    {formatFullTime(data.generatedAt)} 기준. 방문자는 로그인한 상태로 서비스를 쓴 사용자 수(근사값)이고, 집계를
                    시작한 날부터 쌓입니다. 체결은 체결된 주문 건수입니다.
                </p>
            </div>
        );
    };

    return (
        <>
            <div className="admin-filter admin-stats-filter">
                <div className="community-segment" role="group" aria-label="통계 기간">
                    {PERIODS.map((period) => (
                        <button
                            key={period}
                            type="button"
                            aria-pressed={days === period}
                            className={days === period ? 'active' : ''}
                            // 기본 기간은 주소에 넣지 않는다.
                            onClick={() => setSearchParams(period === DEFAULT_DAYS ? { tab: 'stats' } : { tab: 'stats', days: String(period) })}
                        >
                            {period}일
                        </button>
                    ))}
                </div>
                <span className="admin-hint">오늘을 포함한 최근 {days}일 (한국 시간 기준)</span>
            </div>
            {renderBody()}
        </>
    );
};

export default StatsPanel;
