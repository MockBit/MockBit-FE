import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../Login/AuthContext';
import Avatar from '../Profile/Avatar';
import { request } from '../api/client';
import { formatWin } from '../format';
import './Leaderboard.css';

const PERIODS = [
    { value: 'DAILY', label: '일간', basis: '오늘 0시부터' },
    { value: 'WEEKLY', label: '주간', basis: '이번 주 월요일 0시부터' },
    { value: 'MONTHLY', label: '월간', basis: '이번 달 1일 0시부터' },
];

const SORTS = [
    { value: 'PROFIT_RATE', label: '수익률' },
    { value: 'PROFIT_AMOUNT', label: '수익 금액' },
];

const ENTRY_LIMIT = 50;

const startAtFormat = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});

// 손익 색상과 부호는 거래소 화면과 같은 규칙을 쓴다 (0 이상이면 수익 색).
const profitClass = (value) => (Number(value) >= 0 ? 'leaderboard-profit' : 'leaderboard-loss');
const signed = (value, text) => (Number(value) >= 0 ? '+' : '') + text;
const rateText = (value) => signed(value, `${Number(value).toFixed(2)}%`);
const amountText = (value) => signed(value, formatWin(value));

// 맨 위에 따로 보여 주는 내 순위. me는 { rank, nickname, profileImageUrl, profitAmount, profitRate, tradeCount }이고,
// 이 기간에 종료한 거래가 없으면 rank가 null이다. 표의 limit 밖 순위여도 실제 순위가 온다.
const MyRank = ({ me, totalCount }) => {
    const ranked = me.rank !== null && me.rank !== undefined;
    return (
        <section className="my-rank" aria-label="내 순위">
            <div className="my-rank-user">
                <Avatar user={me} size={44} />
                <div>
                    <span className="my-rank-label">내 순위</span>
                    <Link to={`/community/users/${me.userId}`} className="my-rank-nickname">
                        {me.nickname}
                    </Link>
                </div>
            </div>
            <dl className="my-rank-stats">
                <div>
                    <dt>순위</dt>
                    <dd>
                        {ranked ? (
                            <>
                                <strong>{Number(me.rank).toLocaleString()}</strong>위
                                {totalCount > 0 && (
                                    <span className="my-rank-total"> / {Number(totalCount).toLocaleString()}명</span>
                                )}
                            </>
                        ) : (
                            '순위 없음'
                        )}
                    </dd>
                </div>
                <div>
                    <dt>수익률</dt>
                    <dd className={ranked ? profitClass(me.profitRate) : ''}>{ranked ? rateText(me.profitRate) : '-'}</dd>
                </div>
                <div>
                    <dt>수익 금액</dt>
                    <dd className={ranked ? profitClass(me.profitAmount) : ''}>
                        {ranked ? amountText(me.profitAmount) : '-'}
                    </dd>
                </div>
                <div>
                    <dt>거래 수</dt>
                    <dd>{Number(me.tradeCount).toLocaleString()}</dd>
                </div>
            </dl>
            {!ranked && <p className="my-rank-hint">이 기간에 종료한 포지션이 없어 순위에 오르지 않았습니다.</p>}
        </section>
    );
};

const Leaderboard = () => {
    const { isLoggedIn, userId } = useContext(AuthContext);
    const [period, setPeriod] = useState('DAILY');
    const [sort, setSort] = useState('PROFIT_RATE');
    const [retryCount, setRetryCount] = useState(0);
    const [board, setBoard] = useState({
        status: 'loading',
        entries: [],
        startAt: null,
        me: null,
        totalCount: 0,
        message: '',
    });

    useEffect(() => {
        let cancelled = false;
        setBoard((prev) => ({ ...prev, status: 'loading' }));

        request(`/api/leaderboard?period=${period}&sort=${sort}&limit=${ENTRY_LIMIT}`)
            .then((data) => {
                if (cancelled) return;
                setBoard({
                    status: 'ready',
                    entries: (data && data.entries) || [],
                    startAt: (data && data.startAt) || null,
                    me: (data && data.me) || null,
                    totalCount: (data && data.totalCount) || 0,
                    message: '',
                });
            })
            .catch((error) => {
                if (cancelled) return;
                console.error('순위 조회 오류:', error);
                setBoard({
                    status: 'error',
                    entries: [],
                    startAt: null,
                    me: null,
                    totalCount: 0,
                    // 서버가 응답한 오류면 그 메시지를, 연결 실패면 안내 문구를 보여 준다.
                    message: error.status ? error.message : '순위를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.',
                });
            });

        return () => {
            cancelled = true;
        };
    }, [period, sort, retryCount]);

    const currentPeriod = PERIODS.find((item) => item.value === period);
    const basis = board.startAt ? `${startAtFormat.format(new Date(board.startAt))}부터` : currentPeriod.basis;
    const isMe = (entry) => isLoggedIn && userId !== null && String(entry.userId) === String(userId);

    const renderBody = () => {
        // 탭을 바꿔 다시 조회하는 동안에는 이전 표를 흐리게 남겨 화면이 출렁이지 않게 한다.
        if (board.status === 'loading' && board.entries.length === 0) {
            return <div className="leaderboard-state">순위를 불러오는 중입니다...</div>;
        }
        if (board.status === 'error') {
            return (
                <div className="leaderboard-state" role="alert">
                    <p>{board.message}</p>
                    <button className="leaderboard-retry" onClick={() => setRetryCount((count) => count + 1)}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (board.entries.length === 0) {
            return (
                <div className="leaderboard-state">
                    이 기간에 포지션을 종료한 사용자가 아직 없습니다.
                </div>
            );
        }

        return (
            <table
                className={`leaderboard-table ${board.status === 'loading' ? 'is-loading' : ''}`}
                aria-busy={board.status === 'loading'}
            >
                <thead>
                    <tr>
                        <th className="col-rank">순위</th>
                        <th className="col-nickname">닉네임</th>
                        <th className={sort === 'PROFIT_RATE' ? 'sorted' : ''}>수익률</th>
                        <th className={sort === 'PROFIT_AMOUNT' ? 'sorted' : ''}>수익 금액</th>
                        <th>거래 수</th>
                    </tr>
                </thead>
                <tbody>
                    {board.entries.map((entry) => (
                        <tr key={entry.userId} className={isMe(entry) ? 'is-me' : ''}>
                            <td className="col-rank">
                                <span className={`rank-badge ${entry.rank <= 3 ? `rank-${entry.rank}` : ''}`}>
                                    {entry.rank}
                                </span>
                            </td>
                            <td className="col-nickname">
                                <Link to={`/community/users/${entry.userId}`} className="leaderboard-user">
                                    <Avatar user={entry} size={28} />
                                    <span className="leaderboard-nickname">{entry.nickname}</span>
                                </Link>
                                {isMe(entry) && <span className="me-badge">나</span>}
                            </td>
                            <td className={profitClass(entry.profitRate)}>{rateText(entry.profitRate)}</td>
                            <td className={profitClass(entry.profitAmount)}>{amountText(entry.profitAmount)}</td>
                            <td>{Number(entry.tradeCount).toLocaleString()}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    };

    return (
        <div className="leaderboard-page">
            <h2 className="leaderboard-title">랭킹</h2>
            <p className="leaderboard-note">
                {basis} 지금까지의 순위입니다 (한국 시간 기준).
                <br />
                포지션 종료(강제 청산 포함)로 확정된 실현 손익만 집계하며, 보유 중인 포지션의 평가 손익은 포함하지
                않습니다.
            </p>

            <div className="leaderboard-controls">
                <div className="leaderboard-segment" role="group" aria-label="기간">
                    {PERIODS.map((item) => (
                        <button
                            key={item.value}
                            className={period === item.value ? 'active' : ''}
                            aria-pressed={period === item.value}
                            onClick={() => setPeriod(item.value)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
                <div className="leaderboard-segment" role="group" aria-label="정렬 기준">
                    {SORTS.map((item) => (
                        <button
                            key={item.value}
                            className={sort === item.value ? 'active' : ''}
                            aria-pressed={sort === item.value}
                            onClick={() => setSort(item.value)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            </div>

            {board.me ? (
                <MyRank me={board.me} totalCount={board.totalCount} />
            ) : (
                !isLoggedIn &&
                board.status === 'ready' && (
                    <section className="my-rank my-rank-guest" aria-label="내 순위">
                        <p>로그인하면 이 기간의 내 순위를 맨 위에서 볼 수 있습니다.</p>
                        <Link to="/login" className="my-rank-login">
                            로그인
                        </Link>
                    </section>
                )
            )}

            <div className="leaderboard-table-wrap">{renderBody()}</div>
        </div>
    );
};

export default Leaderboard;
