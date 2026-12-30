import React from 'react';
import { EMPTY, formatBtc, formatNumber, formatPercent, formatWon, profitClass, withSign } from '../format';
import { SIDE_LABELS } from './tradingMath';

// 증거금 비율 단계: 경고 기준 이상이면 위험, 그 절반 이상이면 주의.
const ratioLevel = (ratio, warningRatio) => {
    if (ratio >= warningRatio) return 'danger';
    if (ratio >= warningRatio / 2) return 'caution';
    return 'safe';
};

const Metric = ({ label, children, className = '' }) => (
    <div>
        <dt>{label}</dt>
        <dd className={className}>{children}</dd>
    </div>
);

// 보유 포지션. position은 계좌 조회 값에 실시간 손익(pnl, roe, marginRatio, markPrice)을 합친 것이다.
const PositionCard = ({ position, warningRatio, onClose, onEditTpSl }) => {
    if (!position) return <p className="account-empty">보유 중인 포지션이 없습니다.</p>;

    const { side, marginRatio } = position;
    const hasRatio = marginRatio !== null;
    const level = hasRatio ? ratioLevel(marginRatio, warningRatio) : 'safe';
    const lockedBtc = Number(position.btcAmount) - Number(position.sellableBtc);
    const barWidth = hasRatio ? Math.min(100, Math.max(0, marginRatio)) : 0;

    return (
        <div className="position-card">
            {hasRatio && level === 'danger' && (
                <p className="liquidation-warning" role="alert">
                    증거금 비율이 {formatPercent(warningRatio, 0)} 이상입니다. 100%에 도달하면 포지션이 강제 청산됩니다.
                </p>
            )}

            <div className="position-header">
                <span className={`side-badge ${side === 'LONG' ? 'long' : 'short'}`}>
                    {SIDE_LABELS[side]} {formatNumber(position.leverage, 2)}x
                </span>
                <div className={`position-pnl ${position.pnl !== null ? profitClass(position.pnl) : ''}`}>
                    <span className="position-pnl-label">미실현 손익</span>
                    <strong>{position.pnl !== null ? withSign(position.pnl, formatWon(position.pnl)) : EMPTY}</strong>
                    <span>ROE {position.roe !== null ? withSign(position.roe, formatPercent(position.roe)) : EMPTY}</span>
                </div>
                <div className="row-actions">
                    <button onClick={() => onClose('market')}>시장가 청산</button>
                    <button onClick={() => onClose('limit')}>지정가 청산</button>
                    <button onClick={onEditTpSl}>익절·손절 설정</button>
                </div>
            </div>

            <dl className="position-metrics">
                <Metric label="수량">
                    {formatBtc(position.btcAmount)} BTC
                    {lockedBtc > 0 && (
                        <span className="cell-sub" title="미체결 지정가 청산 주문에 묶인 수량을 뺀 값입니다.">
                            청산 가능 {formatBtc(position.sellableBtc)}
                        </span>
                    )}
                </Metric>
                <Metric label="진입가">{formatNumber(position.avgEntryPrice)}</Metric>
                <Metric label="현재가">{formatNumber(position.markPrice)}</Metric>
                <Metric label="청산가" className="text-warning">
                    {formatNumber(position.liquidationPrice)}
                </Metric>
                <Metric label="증거금">{formatWon(position.margin)}</Metric>
                <Metric label="증거금 비율">
                    {hasRatio ? (
                        <div className={`margin-ratio ${level}`}>
                            <span>{formatPercent(marginRatio)}</span>
                            <div
                                className="margin-ratio-bar"
                                role="progressbar"
                                aria-label="증거금 비율"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.round(barWidth)}
                            >
                                <div style={{ width: `${barWidth}%` }} />
                            </div>
                        </div>
                    ) : (
                        EMPTY
                    )}
                </Metric>
                <Metric label="익절가" className={position.takeProfitPrice !== null ? 'text-profit' : ''}>
                    {formatNumber(position.takeProfitPrice)}
                </Metric>
                <Metric label="손절가" className={position.stopLossPrice !== null ? 'text-loss' : ''}>
                    {formatNumber(position.stopLossPrice)}
                </Metric>
            </dl>
        </div>
    );
};

export default PositionCard;
