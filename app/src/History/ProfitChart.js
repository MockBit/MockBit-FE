import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatWin, withSign } from '../format';

const HEIGHT = 260;
const MARGIN = { top: 16, bottom: 30, left: 64 };
const END_LABEL_GAP = 10;
const END_LABEL_CHAR_WIDTH = 8;
const TARGET_Y_TICKS = 4;
const X_LABEL_SPACING = 90;

// 눈금 간격을 1, 2, 5 × 10ⁿ 꼴의 깔끔한 수로 맞춘다.
export const niceStep = (span, count) => {
    const raw = span / count;
    const power = 10 ** Math.floor(Math.log10(raw));
    const normalized = raw / power;
    if (normalized <= 1) return power;
    if (normalized <= 2) return 2 * power;
    if (normalized <= 5) return 5 * power;
    return 10 * power;
};

// 0을 반드시 포함하는 Y축 범위와 눈금.
const buildYAxis = (values) => {
    const min = Math.min(0, ...values);
    const max = Math.max(0, ...values);
    const step = niceStep(max - min || 1, TARGET_Y_TICKS);
    const low = Math.floor(min / step) * step;
    const high = Math.max(Math.ceil(max / step) * step, low + step);
    const ticks = [];
    for (let value = low; value <= high + step / 2; value += step) ticks.push(Math.round(value));
    return { low, high, ticks };
};

// 축 눈금 글자. 한 축에서는 한 가지 단위만 쓴다: 1억 이상이면 억, 1만 이상이면 만, 그보다 작으면 그대로.
export const tickFormatter = (ticks) => {
    const largest = Math.max(...ticks.map(Math.abs));
    const unit = largest >= 1e8 ? { size: 1e8, label: '억' } : largest >= 1e4 ? { size: 1e4, label: '만' } : null;
    return (value) => {
        if (value === 0 || !unit) return value.toLocaleString('ko-KR');
        return `${(value / unit.size).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}${unit.label}`;
    };
};

// 선 끝에 적는 짧은 금액: 1억 이상은 억, 1만 이상은 만 단위로 줄인다. 정확한 값은 요약 카드, 툴팁, 표에 있다.
const compactSigned = (value) => {
    const size = Math.abs(value);
    const unit = size >= 1e8 ? { size: 1e8, label: '억' } : size >= 1e4 ? { size: 1e4, label: '만' } : { size: 1, label: '' };
    const digits = (size / unit.size).toLocaleString('ko-KR', { maximumFractionDigits: unit.label ? 1 : 0 });
    return `${value < 0 ? '-' : '+'}${digits}${unit.label}`;
};

const shortDate = (date) => date.slice(5).replace('-', '.'); // "2026-12-01" → "12.01"
const fullDate = (date) => date.replace(/-/g, '.');
const signedWin = (value) => withSign(value, formatWin(value));

// 날짜별 누적 실현 손익 그래프. daily는 오래된 날짜부터 [{ date, realizedProfit, cumulativeProfit, closedCount }].
const ProfitChart = ({ daily }) => {
    const containerRef = useRef(null);
    const [width, setWidth] = useState(0);
    const [activeIndex, setActiveIndex] = useState(null);

    // 글자가 늘어나거나 줄지 않도록 실제 너비를 재서 그 크기로 그린다.
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    const values = useMemo(() => daily.map((day) => Number(day.cumulativeProfit)), [daily]);
    const yAxis = useMemo(() => buildYAxis(values), [values]);
    const formatTick = useMemo(() => tickFormatter(yAxis.ticks), [yAxis]);

    const count = daily.length;
    const lastIndex = count - 1;
    const lastValue = values[lastIndex];
    // 끝 값은 선 끝 오른쪽에 적는다. 선 위나 아래에 두면 급등락 구간의 선과 겹친다.
    const endLabel = compactSigned(lastValue);
    const rightMargin = END_LABEL_GAP + endLabel.length * END_LABEL_CHAR_WIDTH + 4;
    const plotWidth = Math.max(0, width - MARGIN.left - rightMargin);
    const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
    const xAt = (index) => MARGIN.left + (count > 1 ? (index / lastIndex) * plotWidth : plotWidth / 2);
    const yAt = (value) => MARGIN.top + ((yAxis.high - value) / (yAxis.high - yAxis.low)) * plotHeight;

    const linePath = values.map((value, index) => `${index === 0 ? 'M' : 'L'}${xAt(index)},${yAt(value)}`).join(' ');
    const areaPath = `${linePath} L${xAt(lastIndex)},${yAt(0)} L${xAt(0)},${yAt(0)} Z`;

    // X축 날짜는 겹치지 않을 만큼만, 처음과 끝을 포함해 고르게 뽑는다.
    const xLabelCount = Math.max(2, Math.min(count, Math.floor(plotWidth / X_LABEL_SPACING) + 1));
    const xLabelIndexes = [
        ...new Set(Array.from({ length: xLabelCount }, (_, i) => Math.round((i * lastIndex) / (xLabelCount - 1)))),
    ];

    const indexFromPointer = (event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const ratio = plotWidth > 0 ? (event.clientX - bounds.left - MARGIN.left) / plotWidth : 0;
        return Math.min(lastIndex, Math.max(0, Math.round(ratio * lastIndex)));
    };

    const handleKeyDown = (event) => {
        const current = activeIndex === null ? lastIndex : activeIndex;
        const moves = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: lastIndex };
        if (!(event.key in moves)) return;
        event.preventDefault();
        setActiveIndex(Math.min(lastIndex, Math.max(0, moves[event.key])));
    };

    const active = activeIndex !== null && activeIndex <= lastIndex ? daily[activeIndex] : null;
    const activeX = active ? xAt(activeIndex) : 0;
    const tooltipOnLeft = activeX > width / 2;
    const lastY = yAt(lastValue);

    return (
        <div className="profit-chart" ref={containerRef}>
            {width > 0 && (
                <svg
                    width={width}
                    height={HEIGHT}
                    role="img"
                    tabIndex={0}
                    aria-label={`최근 ${count}일 누적 실현 손익 그래프. 마지막 날 누적 ${signedWin(lastValue)}. 좌우 화살표 키로 날짜별 값을 볼 수 있습니다.`}
                    onPointerMove={(event) => setActiveIndex(indexFromPointer(event))}
                    onPointerLeave={() => setActiveIndex(null)}
                    onFocus={() => setActiveIndex((current) => (current === null ? lastIndex : current))}
                    onBlur={() => setActiveIndex(null)}
                    onKeyDown={handleKeyDown}
                >
                    {yAxis.ticks.map((tick) => (
                        <g key={tick}>
                            <line
                                className={tick === 0 ? 'profit-chart-baseline' : 'profit-chart-grid'}
                                x1={MARGIN.left}
                                x2={width - rightMargin}
                                y1={yAt(tick)}
                                y2={yAt(tick)}
                            />
                            <text className="profit-chart-tick" x={MARGIN.left - 8} y={yAt(tick)} textAnchor="end" dominantBaseline="middle">
                                {formatTick(tick)}
                            </text>
                        </g>
                    ))}

                    {xLabelIndexes.map((index, order) => {
                        const isLast = order === xLabelIndexes.length - 1;
                        const anchor = order === 0 ? 'start' : isLast ? 'end' : 'middle';
                        return (
                            <text key={index} className="profit-chart-tick" x={xAt(index)} y={HEIGHT - 10} textAnchor={anchor}>
                                {shortDate(daily[index].date)}
                            </text>
                        );
                    })}

                    <path className="profit-chart-area" d={areaPath} />
                    <path className="profit-chart-line" d={linePath} />

                    {active && (
                        <line
                            className="profit-chart-crosshair"
                            x1={activeX}
                            x2={activeX}
                            y1={MARGIN.top}
                            y2={HEIGHT - MARGIN.bottom}
                        />
                    )}

                    {/* 마지막 값만 직접 적고 나머지는 축, 툴팁, 표가 맡는다. */}
                    <circle className="profit-chart-dot" cx={xAt(lastIndex)} cy={lastY} r={4} />
                    <text
                        className="profit-chart-end-label"
                        x={xAt(lastIndex) + END_LABEL_GAP}
                        y={lastY}
                        dominantBaseline="middle"
                    >
                        {endLabel}
                    </text>

                    {active && activeIndex !== lastIndex && (
                        <circle className="profit-chart-dot" cx={activeX} cy={yAt(values[activeIndex])} r={4} />
                    )}
                </svg>
            )}

            {active && (
                <div
                    className="profit-chart-tooltip"
                    role="status"
                    style={{
                        left: activeX,
                        transform: tooltipOnLeft ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)',
                    }}
                >
                    <div className="profit-chart-tooltip-date">{fullDate(active.date)}</div>
                    <div className="profit-chart-tooltip-row">
                        <strong>{signedWin(active.cumulativeProfit)}</strong>
                        <span>
                            <i className="profit-chart-key" aria-hidden="true" />
                            누적 실현 손익
                        </span>
                    </div>
                    <div className="profit-chart-tooltip-row">
                        <strong>{signedWin(active.realizedProfit)}</strong>
                        <span>그날 실현 손익 · 종료 {Number(active.closedCount).toLocaleString('ko-KR')}건</span>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ProfitChart;
