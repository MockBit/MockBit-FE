import React, { useEffect, useMemo, useRef, useState } from 'react';
import { niceStep, tickFormatter } from '../History/ProfitChart';

const HEIGHT = 240;
const MARGIN = { top: 16, bottom: 30, left: 52 };
const END_LABEL_GAP = 10;
const END_LABEL_CHAR_WIDTH = 8;
const TARGET_Y_TICKS = 4;
const X_LABEL_SPACING = 90;

// 0부터 시작하는 Y축. 건수라서 눈금은 정수로만 둔다.
const buildYAxis = (values) => {
    const max = Math.max(1, ...values);
    const step = Math.max(1, niceStep(max, TARGET_Y_TICKS));
    const high = Math.ceil(max / step) * step;
    const ticks = [];
    for (let value = 0; value <= high; value += step) ticks.push(value);
    return { high, ticks };
};

// 선 끝에 적는 짧은 건수: 1억 이상은 억, 1만 이상은 만 단위로 줄인다. 정확한 값은 툴팁과 표에 있다.
const compactCount = (value) => {
    const unit = value >= 1e8 ? { size: 1e8, label: '억' } : value >= 1e4 ? { size: 1e4, label: '만' } : { size: 1, label: '' };
    return `${(value / unit.size).toLocaleString('ko-KR', { maximumFractionDigits: unit.label ? 1 : 0 })}${unit.label}`;
};

const shortDate = (date) => date.slice(5).replace('-', '.'); // "2026-12-01" → "12.01"
const fullDate = (date) => date.replace(/-/g, '.');

// 날짜별 건수 한 가지를 그리는 선 그래프 (투자내역의 손익 그래프와 같은 모양).
// daily는 오래된 날짜부터 [{ date, [metric.key]: 건수 }], metric은 { key, label, unit }.
const DailyCountChart = ({ daily, metric }) => {
    const containerRef = useRef(null);
    const [width, setWidth] = useState(0);
    const [activeIndex, setActiveIndex] = useState(null);

    // 글자가 늘어나거나 줄지 않도록 실제 너비를 재서 그 크기로 그린다.
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    const values = useMemo(() => daily.map((day) => Number(day[metric.key]) || 0), [daily, metric.key]);
    const yAxis = useMemo(() => buildYAxis(values), [values]);
    const formatTick = useMemo(() => tickFormatter(yAxis.ticks), [yAxis]);
    const exact = (value) => `${value.toLocaleString('ko-KR')}${metric.unit}`;

    const count = daily.length;
    const lastIndex = count - 1;
    const lastValue = values[lastIndex];
    // 끝 값은 선 끝 오른쪽에 적는다.
    const endLabel = compactCount(lastValue);
    const rightMargin = END_LABEL_GAP + endLabel.length * END_LABEL_CHAR_WIDTH + 4;
    const plotWidth = Math.max(0, width - MARGIN.left - rightMargin);
    const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
    const xAt = (index) => MARGIN.left + (count > 1 ? (index / lastIndex) * plotWidth : plotWidth / 2);
    const yAt = (value) => MARGIN.top + ((yAxis.high - value) / yAxis.high) * plotHeight;

    const linePath = values.map((value, index) => `${index === 0 ? 'M' : 'L'}${xAt(index)},${yAt(value)}`).join(' ');
    const areaPath = `${linePath} L${xAt(lastIndex)},${yAt(0)} L${xAt(0)},${yAt(0)} Z`;

    // X축 날짜는 겹치지 않을 만큼만, 마지막 날(오늘)부터 같은 간격으로 적는다.
    const xLabelCapacity = Math.max(2, Math.floor(plotWidth / X_LABEL_SPACING) + 1);
    const xLabelStep = Math.max(1, Math.ceil(lastIndex / (xLabelCapacity - 1)));
    const xLabelIndexes = [];
    for (let index = lastIndex; index >= 0; index -= xLabelStep) xLabelIndexes.unshift(index);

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

    // 기간을 줄이면 가리키던 날이 없어질 수 있다.
    const active = activeIndex !== null && activeIndex <= lastIndex ? daily[activeIndex] : null;
    const activeX = active ? xAt(activeIndex) : 0;
    const tooltipOnLeft = activeX > width / 2;
    const lastY = yAt(lastValue);

    return (
        <div className="profit-chart daily-count-chart" ref={containerRef}>
            {width > 0 && (
                <svg
                    width={width}
                    height={HEIGHT}
                    role="img"
                    tabIndex={0}
                    aria-label={`최근 ${count}일 ${metric.label} 추이 그래프. 마지막 날 ${exact(lastValue)}. 좌우 화살표 키로 날짜별 값을 볼 수 있습니다.`}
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

                    {xLabelIndexes.map((index) => {
                        const anchor = index === 0 ? 'start' : index === lastIndex ? 'end' : 'middle';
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
                    <text className="profit-chart-end-label" x={xAt(lastIndex) + END_LABEL_GAP} y={lastY} dominantBaseline="middle">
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
                        <strong>{exact(values[activeIndex])}</strong>
                        <span>
                            <i className="profit-chart-key" aria-hidden="true" />
                            {metric.label}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DailyCountChart;
