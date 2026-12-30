import { registerOverlay } from 'klinecharts';

const OVERLAY_NAME = 'labeledPriceLine';
const LABEL_TEXT_COLOR = '#ffffff';

const formatPrice = (value) => Number(value).toLocaleString('ko-KR', { maximumFractionDigits: 2 });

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

// 차트 폭 전체에 걸친 점선 + 왼쪽 이름표 + Y축 가격표.
registerOverlay({
    name: OVERLAY_NAME,
    totalStep: 2,
    lock: true,
    needDefaultPointFigure: false,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: false,
    createPointFigures: ({ overlay, coordinates, bounding }) => {
        const { label, color } = overlay.extendData;
        const { y } = coordinates[0];
        return [
            {
                type: 'line',
                attrs: { coordinates: [{ x: 0, y }, { x: bounding.width, y }] },
                styles: { style: 'dashed', dashedValue: [6, 4], size: 1, color },
                ignoreEvent: true,
            },
            {
                type: 'text',
                attrs: { x: 8, y, text: label, align: 'left', baseline: 'middle' },
                styles: labelStyles(color),
                ignoreEvent: true,
            },
        ];
    },
    createYAxisFigures: ({ overlay, coordinates, bounding, yAxis }) => {
        const { color } = overlay.extendData;
        const fromZero = yAxis ? yAxis.isFromZero() : false;
        return {
            type: 'text',
            attrs: {
                x: fromZero ? 0 : bounding.width,
                y: coordinates[0].y,
                text: formatPrice(overlay.points[0].value),
                align: fromZero ? 'left' : 'right',
                baseline: 'middle',
            },
            styles: labelStyles(color),
            ignoreEvent: true,
        };
    },
});

// id에 해당하는 가격선을 다시 그린다. price가 null이면 선을 지운다.
export const showPriceLine = (chart, { id, price, label, color }) => {
    chart.removeOverlay(id);
    if (price === null) return;

    chart.createOverlay({
        name: OVERLAY_NAME,
        id,
        lock: true,
        points: [{ value: price }],
        extendData: { label, color },
    });
};
