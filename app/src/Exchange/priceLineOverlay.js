import { registerOverlay } from 'klinecharts';

const OVERLAY_NAME = 'priceLines';
const OVERLAY_ID = 'price-lines';
const LABEL_TEXT_COLOR = '#ffffff';

// 가격 축 밖에 있는 선을 알리는 이름표의 자리. 위쪽은 차트 왼쪽 위의 시세 글자 줄 아래에서 시작한다.
const EDGE_TOP = 40;
const EDGE_BOTTOM = 14;
const EDGE_RIGHT = 8;
const EDGE_LABEL_SPACING = 24;
// 이름표 한 개의 높이. 가격이 가까운 선들의 이름표가 겹치지 않게 이만큼씩 띄운다.
const LABEL_HEIGHT = 20;

const formatPrice = (value, digits) => Number(value).toLocaleString('ko-KR', { maximumFractionDigits: digits });

const labelStyles = (color) => ({
    style: 'fill',
    color: LABEL_TEXT_COLOR,
    backgroundColor: color,
    borderColor: color,
    size: 12,
    paddingLeft: 6,
    paddingRight: 6,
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

// 가격선 묶음. extendData.lines는 [{ label, price, color, solid }].
// 축 범위 안의 선: 차트 폭 전체에 걸친 선 + 왼쪽 이름표 + Y축 가격표.
// 축 범위 밖의 선: 축척은 그대로 두고, 그 방향 가장자리에 "청산가 59,460,000 ↓" 꼴의 이름표만 둔다.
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

        const edgeLabel = (line, y, arrow) => ({
            type: 'text',
            attrs: {
                x: bounding.width - EDGE_RIGHT,
                y,
                text: `${line.label} ${formatPrice(line.price, precision.price)} ${arrow}`,
                align: 'right',
                baseline: 'middle',
            },
            styles: labelStyles(line.color),
            ignoreEvent: true,
        });
        above.forEach((line, index) => figures.push(edgeLabel(line, EDGE_TOP + index * EDGE_LABEL_SPACING, '↑')));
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

// 가격선들을 다시 그린다. lines는 [{ label, price, color, solid }]이고, 비어 있으면 모두 지운다.
export const showPriceLines = (chart, lines) => {
    chart.removeOverlay(OVERLAY_ID);
    if (lines.length === 0) return;

    chart.createOverlay({
        name: OVERLAY_NAME,
        id: OVERLAY_ID,
        lock: true,
        // 오버레이가 그려지려면 점이 하나는 있어야 한다. 실제 자리는 선마다 extendData의 가격으로 정한다.
        points: [{ value: lines[0].price }],
        extendData: { lines },
    });
};
