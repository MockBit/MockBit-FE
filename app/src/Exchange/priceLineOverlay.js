import { registerIndicator, registerOverlay, utils } from 'klinecharts';

const OVERLAY_NAME = 'priceLines';
const OVERLAY_ID = 'price-lines';
const RANGE_INDICATOR = 'priceLineRange';
const CANDLE_PANE = 'candle_pane';
const LABEL_TEXT_COLOR = '#ffffff';

// 가격 축 밖에 있는 선을 알리는 이름표의 자리. 위쪽은 차트 왼쪽 위의 시세 글자(시·고·저·종·거래량) 아래에서 시작한다.
// 시세 글자는 차트가 좁으면 여러 줄로 꺾이므로, 차트 폭으로 줄 수를 어림해 그만큼 내려서 둔다.
const LEGEND_TEXT_WIDTH = 800;
const LEGEND_ROW_HEIGHT = 20;
const LEGEND_MAX_ROWS = 4;
const EDGE_TOP_GAP = 24;
const EDGE_BOTTOM = 14;
const EDGE_RIGHT = 8;
const EDGE_LABEL_SPACING = 24;

// 보이는 캔들 밖에 있는 선도, 가까우면 가격 축 범위에 넣어 실제 선으로 그린다.
// 선을 넣었을 때 축 범위가 보이는 캔들 가격 폭의 이 배수를 넘으면(캔들이 납작해지면) 넣지 않고 가장자리 이름표로 알린다.
const MAX_STRETCH = 3;
// 이미 넣은 선은 이 배수까지 그대로 둔다. 시세가 오르내릴 때마다 축이 들썩이지 않게 한다.
const KEEP_STRETCH = 3.6;
// 이름표 한 개의 높이. 가격이 가까운 선들의 이름표가 겹치지 않게 이만큼씩 띄운다.
const LABEL_HEIGHT = 20;

const formatPrice = (value, digits) => Number(value).toLocaleString('ko-KR', { maximumFractionDigits: digits });

const LABEL_TEXT_SIZE = 12;
const LABEL_PADDING_X = 6;

const labelStyles = (color, weight = 'normal') => ({
    style: 'fill',
    color: LABEL_TEXT_COLOR,
    backgroundColor: color,
    borderColor: color,
    size: LABEL_TEXT_SIZE,
    weight,
    paddingLeft: LABEL_PADDING_X,
    paddingRight: LABEL_PADDING_X,
    paddingTop: 3,
    paddingBottom: 3,
    borderRadius: 2,
});

// 가까이 붙은 선들의 이름표 자리(labelY)를 정한다. 선은 제 가격에 두고 이름표만 위아래로 벌린다.
const spreadLabels = (inside, height) => {
    const sorted = [...inside].sort((a, b) => a.y - b.y);
    sorted.forEach((line, index) => {
        const previous = sorted[index - 1];
        line.labelY = previous ? Math.max(line.y, previous.labelY + LABEL_HEIGHT) : line.y;
    });
    // 아래로 밀려 차트 밖으로 나가면 아래쪽부터 다시 위로 올린다.
    let limit = height - LABEL_HEIGHT / 2;
    for (let index = sorted.length - 1; index >= 0; index -= 1) {
        sorted[index].labelY = Math.min(sorted[index].labelY, limit);
        limit = sorted[index].labelY - LABEL_HEIGHT;
    }
    return sorted;
};

// 선들을 지금 가격 축 범위 안(inside, y 좌표와 이름표 자리 포함)과 위(above), 아래(below)로 나눈다.
// above와 below는 가격이 높은 것부터다.
const splitByRange = (lines, yAxis, height) => {
    const inside = [];
    const above = [];
    const below = [];
    lines.forEach((line) => {
        const y = yAxis.convertToPixel(line.price);
        if (y < 0) above.push(line);
        else if (y > height) below.push(line);
        else inside.push({ ...line, y });
    });
    const byPriceDesc = (a, b) => b.price - a.price;
    return { inside: spreadLabels(inside, height), above: above.sort(byPriceDesc), below: below.sort(byPriceDesc) };
};

// 현재가에서 얼마나 떨어져 있는지: " (+2.38%)". 현재가를 모르면 빈 글자.
const distanceText = (price, lastPrice) => {
    if (!(lastPrice > 0)) return '';
    const percent = ((price - lastPrice) / lastPrice) * 100;
    return ` (${percent > 0 ? '+' : ''}${percent.toFixed(2)}%)`;
};

// 가격선 묶음. extendData는 { lines: [{ label, price, color, solid }], getLastPrice, edgeBoxes }.
// edgeBoxes에는 그릴 때마다 가장자리 이름표의 자리([{ y, left }])를 적어 둔다.
// 축 범위 안의 선: 차트 폭 전체에 걸친 선 + 왼쪽 이름표 + Y축 가격표.
// 축 범위 밖의 선: 그 방향 가장자리에 "↓ 청산가 59,460,000 (-2.38%)" 꼴의 이름표만 둔다 (괄호 안은 현재가 대비).
registerOverlay({
    name: OVERLAY_NAME,
    totalStep: 2,
    lock: true,
    needDefaultPointFigure: false,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: false,
    createPointFigures: ({ overlay, bounding, precision, yAxis }) => {
        if (!yAxis) return [];
        const { inside, above, below } = splitByRange(overlay.extendData.lines, yAxis, bounding.height);
        const figures = [];

        inside.forEach(({ label, color, solid, y, labelY }) => {
            figures.push({
                type: 'line',
                attrs: { coordinates: [{ x: 0, y }, { x: bounding.width, y }] },
                styles: solid ? { style: 'solid', size: 1, color } : { style: 'dashed', dashedValue: [6, 4], size: 1, color },
                ignoreEvent: true,
            });
            figures.push({
                type: 'text',
                attrs: { x: 8, y: labelY, text: label, align: 'left', baseline: 'middle' },
                styles: labelStyles(color),
                ignoreEvent: true,
            });
        });

        const lastPrice = overlay.extendData.getLastPrice();
        const { edgeBoxes } = overlay.extendData;
        edgeBoxes.length = 0;
        const edgeLabel = (line, y, arrow) => {
            const text = `${arrow} ${line.label} ${formatPrice(line.price, precision.price)}${distanceText(line.price, lastPrice)}`;
            const width = utils.calcTextWidth(text, LABEL_TEXT_SIZE, 'bold') + LABEL_PADDING_X * 2;
            edgeBoxes.push({ y, left: bounding.width - EDGE_RIGHT - width });
            return {
                type: 'text',
                attrs: { x: bounding.width - EDGE_RIGHT, y, text, align: 'right', baseline: 'middle' },
                styles: labelStyles(line.color, 'bold'),
                ignoreEvent: true,
            };
        };
        const legendRows = Math.min(LEGEND_MAX_ROWS, Math.ceil(LEGEND_TEXT_WIDTH / bounding.width));
        const edgeTop = legendRows * LEGEND_ROW_HEIGHT + EDGE_TOP_GAP;
        above.forEach((line, index) => figures.push(edgeLabel(line, edgeTop + index * EDGE_LABEL_SPACING, '↑')));
        below.forEach((line, index) => {
            const fromBottom = below.length - 1 - index;
            figures.push(edgeLabel(line, bounding.height - EDGE_BOTTOM - fromBottom * EDGE_LABEL_SPACING, '↓'));
        });
        return figures;
    },
    createYAxisFigures: ({ overlay, bounding, precision, yAxis }) => {
        if (!yAxis) return [];
        const fromZero = yAxis.isFromZero();
        const { inside } = splitByRange(overlay.extendData.lines, yAxis, bounding.height);
        return inside.map(({ price, color, labelY }) => ({
            type: 'text',
            attrs: {
                x: fromZero ? 0 : bounding.width,
                y: labelY,
                text: formatPrice(price, precision.price),
                align: fromZero ? 'left' : 'right',
                baseline: 'middle',
            },
            styles: labelStyles(color),
            ignoreEvent: true,
        }));
    },
});

// 가격 축 범위만 넓히는 지표. 아무것도 그리지 않고, 값(calcParams의 [낮은 가격, 높은 가격])이 축 범위 계산에만 들어간다.
registerIndicator({
    name: RANGE_INDICATOR,
    shortName: '',
    series: 'price',
    visible: false,
    calcParams: [0, 0],
    figures: [{ key: 'low' }, { key: 'high' }],
    calc: (dataList, { calcParams }) => dataList.map(() => ({ low: calcParams[0], high: calcParams[1] })),
});

// 차트마다 기억해 둘 것: { lines, kept(축 범위에 넣은 선의 이름), range([낮은 가격, 높은 가격] | null),
// edgeBoxes(지금 그려진 가장자리 이름표의 자리) }
const chartStates = new WeakMap();

// 지금 그려진 가장자리 이름표의 자리: [{ y(이름표 가운데 높이), left(이름표 왼쪽 끝) }]. 캔들 영역 안의 좌표다.
export const edgeLabelBoxes = (chart) => {
    const state = chartStates.get(chart);
    return state ? state.edgeBoxes : [];
};

// 지금 화면에 보이는 캔들의 가격 범위. 캔들이 없으면 null.
// 차트가 가격 축을 정할 때 보는 구간(realFrom~realTo)과 같은 구간을 본다. from~to는 화면 밖 캔들까지 포함한다.
const visibleCandleRange = (chart) => {
    const { realFrom, realTo } = chart.getVisibleRange();
    const dataList = chart.getDataList();
    let low = Infinity;
    let high = -Infinity;
    for (let index = Math.max(0, realFrom); index < Math.min(dataList.length, realTo); index += 1) {
        low = Math.min(low, dataList[index].low);
        high = Math.max(high, dataList[index].high);
    }
    return high > low ? { low, high } : null;
};

// 보이는 캔들 밖의 선 가운데 축 범위에 넣을 것을 가까운 것부터 고른다.
const pickLinesForAxis = (lines, { low, high }, kept) => {
    const span = high - low;
    const outside = lines
        .map((line) => ({ line, distance: line.price > high ? line.price - high : low - line.price }))
        .filter(({ distance }) => distance > 0)
        .sort((a, b) => a.distance - b.distance);
    let top = high;
    let bottom = low;
    const picked = [];
    outside.forEach(({ line }) => {
        const nextTop = Math.max(top, line.price);
        const nextBottom = Math.min(bottom, line.price);
        const limit = (kept.has(line.label) ? KEEP_STRETCH : MAX_STRETCH) * span;
        if (nextTop - nextBottom > limit) return;
        top = nextTop;
        bottom = nextBottom;
        picked.push(line);
    });
    return picked;
};

// 가격 축 범위를 지금 화면에 맞춘다: 가까운 선은 축에 넣고, 먼 선은 뺀다.
// 보이는 구간이나 캔들 값이 바뀔 때마다 부른다 (달라진 게 없으면 아무 일도 하지 않는다).
export const refreshPriceLineRange = (chart) => {
    const state = chartStates.get(chart);
    if (!state) return;
    const candles = visibleCandleRange(chart);
    // 캔들이 아직 없으면 그대로 두고, 캔들이 들어온 뒤 다시 맞춘다.
    if (!candles && state.lines.length > 0) return;

    const picked = candles ? pickLinesForAxis(state.lines, candles, state.kept) : [];
    state.kept = new Set(picked.map((line) => line.label));
    const prices = picked.map((line) => line.price);
    const range = prices.length > 0 ? [Math.min(...prices), Math.max(...prices)] : null;
    const previous = state.range;
    if ((!range && !previous) || (range && previous && range[0] === previous[0] && range[1] === previous[1])) return;

    state.range = range;
    if (!range) chart.removeIndicator(CANDLE_PANE, RANGE_INDICATOR);
    else if (previous) chart.overrideIndicator({ name: RANGE_INDICATOR, calcParams: range }, CANDLE_PANE);
    else chart.createIndicator({ name: RANGE_INDICATOR, calcParams: range }, true, { id: CANDLE_PANE });
};

// 가격선들을 다시 그린다. lines는 [{ label, price, color, solid }]이고, 비어 있으면 모두 지운다.
export const showPriceLines = (chart, lines) => {
    let state = chartStates.get(chart);
    if (!state) {
        state = { lines: [], kept: new Set(), range: null, edgeBoxes: [] };
        chartStates.set(chart, state);
        // 차트를 옮기거나 확대·축소하면 보이는 캔들이 달라지므로 축 범위를 다시 맞춘다.
        chart.subscribeAction('onVisibleRangeChange', () => refreshPriceLineRange(chart));
    }
    state.lines = lines;
    refreshPriceLineRange(chart);

    chart.removeOverlay(OVERLAY_ID);
    state.edgeBoxes.length = 0;
    if (lines.length === 0) return;

    chart.createOverlay({
        name: OVERLAY_NAME,
        id: OVERLAY_ID,
        lock: true,
        // 오버레이가 그려지려면 점이 하나는 있어야 한다. 실제 자리는 선마다 extendData의 가격으로 정한다.
        points: [{ value: lines[0].price }],
        extendData: {
            lines,
            edgeBoxes: state.edgeBoxes,
            // 현재가(마지막 캔들의 종가). 캔들이 없으면 null.
            getLastPrice: () => {
                const dataList = chart.getDataList();
                return dataList.length > 0 ? dataList[dataList.length - 1].close : null;
            },
        },
    });
};
