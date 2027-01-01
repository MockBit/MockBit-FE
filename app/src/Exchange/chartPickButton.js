import { edgeLabelBoxes } from './priceLineOverlay';

const CANDLE_PANE = 'candle_pane';
// 버튼과 가격 축(또는 가장자리 이름표) 사이의 간격
const GAP = 4;
// 가장자리 이름표 한 개의 높이 (priceLineOverlay의 이름표와 같다)
const EDGE_LABEL_HEIGHT = 20;

// 차트의 십자선 높이에 "+" 버튼을 띄운다. 가격 축 바로 왼쪽에 두고, 누르면 십자선이 가리키는 가격으로 onPick(price)를 부른다.
// 차트의 다른 곳을 누르거나 끄는 동작은 그대로다. 가격은 이 버튼을 눌렀을 때만 나간다.
// 돌려주는 값: { setLabel(label), destroy() }.
// label은 가격이 들어갈 칸의 이름("주문 가격", "종료 가격")이고, null이면 넣을 칸이 없으니 버튼을 보이지 않는다.
export const attachPickButton = (chart, onPick) => {
    // 버튼을 차트 컨테이너 안에 넣는다. 마우스가 버튼 위에 있어도 차트가 마우스 이동을 계속 받아서 십자선이 사라지지 않는다.
    const container = chart.getDom();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chart-pick-button';
    button.textContent = '+';
    button.hidden = true;
    container.appendChild(button);

    let label = null;
    // 십자선의 높이(캔들 영역 안의 y 좌표). 버튼이 보이지 않으면 null.
    let crosshairY = null;

    // 그 높이의 가격. 가격 축은 시세에 따라 계속 움직이므로 쓸 때마다 다시 구한다.
    const priceAt = (y) => {
        const { value } = chart.convertFromPixel({ y }, { paneId: CANDLE_PANE });
        return value > 0 ? value : null;
    };

    const hide = () => {
        crosshairY = null;
        button.hidden = true;
    };

    const place = (crosshair) => {
        if (!label || crosshair.paneId !== CANDLE_PANE || typeof crosshair.y !== 'number' || priceAt(crosshair.y) === null) {
            hide();
            return;
        }
        crosshairY = crosshair.y;
        button.hidden = false;

        const pane = chart.getSize(CANDLE_PANE, 'root');
        const main = chart.getSize(CANDLE_PANE, 'main');
        const size = button.offsetHeight;
        const left = pane.left + main.left;
        const top = pane.top + main.top;

        // 가격 축 바로 왼쪽. 그 높이에 가장자리 이름표("↓ 청산가 ...")가 있으면 이름표를 가리지 않게 그 왼쪽으로 옮긴다.
        let x = main.width - GAP - size;
        edgeLabelBoxes(chart).forEach((box) => {
            if (Math.abs(box.y - crosshair.y) < (EDGE_LABEL_HEIGHT + size) / 2) x = Math.min(x, box.left - GAP - size);
        });
        const y = Math.min(Math.max(crosshair.y - size / 2, 0), main.height - size);
        button.style.transform = `translate(${Math.round(left + Math.max(x, 0))}px, ${Math.round(top + y)}px)`;
    };

    const pick = () => {
        if (crosshairY === null) return;
        const price = priceAt(crosshairY);
        if (price !== null) onPick(price);
    };

    // 버튼을 누르는 것이 차트 이동(끌기)의 시작이나 십자선을 지우는 탭으로 읽히지 않게, 누름은 차트로 넘기지 않는다.
    const keepFromChart = (event) => event.stopPropagation();

    // 십자선이 사라질 때는 차트가 알려 주지 않으므로, 마우스가 차트를 벗어나거나 차트를 새로 터치할 때 버튼을 숨긴다.
    // 터치한 자리에 십자선이 뜨거나 옮겨 가면 차트가 알려 주므로 그때 다시 보인다.
    // 다만 직전과 똑같은 자리를 터치하면 십자선이 그대로라 차트가 알려 주지 않으니, 그때는 숨기지 않는다.
    let lastTouch = null;
    const onTouchStart = (event) => {
        if (button.contains(event.target)) return;
        const box = container.getBoundingClientRect();
        const touch = { x: event.touches[0].clientX - box.left, y: event.touches[0].clientY - box.top };
        const sameSpot = lastTouch !== null && lastTouch.x === touch.x && lastTouch.y === touch.y;
        lastTouch = touch;
        if (!sameSpot) hide();
    };

    // 터치는 차트보다 먼저 받아야(capture) 숨긴 뒤에 차트가 알려 주는 십자선으로 다시 보일 수 있다.
    const touchOptions = { capture: true, passive: true };
    chart.subscribeAction('onCrosshairChange', place);
    container.addEventListener('mouseleave', hide);
    container.addEventListener('touchstart', onTouchStart, touchOptions);
    button.addEventListener('mousedown', keepFromChart);
    button.addEventListener('touchstart', keepFromChart, { passive: true });
    button.addEventListener('click', pick);

    return {
        setLabel: (next) => {
            label = next;
            if (!next) {
                hide();
                return;
            }
            const text = `이 가격을 ${next}에 입력`;
            button.title = text;
            button.setAttribute('aria-label', text);
        },
        destroy: () => {
            chart.unsubscribeAction('onCrosshairChange', place);
            container.removeEventListener('mouseleave', hide);
            container.removeEventListener('touchstart', onTouchStart, touchOptions);
            button.remove();
        },
    };
};
