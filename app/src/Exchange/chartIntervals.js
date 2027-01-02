import { DAY_UNIT, MONTH_UNIT, WEEK_UNIT } from '../api/markets';

// 차트의 시간 간격 목록과, 바에 고정한 간격을 브라우저에 기억하는 일.

// 고를 수 있는 간격 전체(unit은 캔들 API에 보내는 값). 짧은 것부터 긴 순서이고, 화면에서도 항상 이 순서로 보여 준다.
export const INTERVALS = [
    { unit: '1', label: '1분' },
    { unit: '3', label: '3분' },
    { unit: '5', label: '5분' },
    { unit: '10', label: '10분' },
    { unit: '15', label: '15분' },
    { unit: '30', label: '30분' },
    { unit: '60', label: '1시간' },
    { unit: '240', label: '4시간' },
    { unit: DAY_UNIT, label: '일' },
    { unit: WEEK_UNIT, label: '주' },
    { unit: MONTH_UNIT, label: '월' },
];

// 거래 화면을 열 때 선택돼 있는 간격. 고른 간격은 기억하지 않아서, 열 때마다 이 간격(일봉)으로 시작한다.
export const DEFAULT_INTERVAL = DAY_UNIT;

// 처음 방문했을 때 바에 고정돼 있는 간격.
const DEFAULT_PINNED = ['1', '15', '60', '240', DAY_UNIT, WEEK_UNIT];

// 고정한 간격은 로그인과 상관없이 브라우저마다 기억한다.
export const STORAGE_KEY = 'mockbit-chart-intervals';

export const intervalLabel = (unit) => INTERVALS.find((interval) => interval.unit === unit).label;

// units에서 아는 간격만 골라 목록 순서로 돌려준다 (모르는 값과 겹친 값은 빠진다).
export const sortUnits = (units) => INTERVALS.map(({ unit }) => unit).filter((unit) => units.includes(unit));

export const defaultPinned = () => sortUnits(DEFAULT_PINNED);

// 저장해 둔 글(JSON, { pinned: [...] })에서 고정한 간격들을 읽는다.
// 모르는 값은 버리고, 읽을 수 없거나 하나도 남지 않으면 기본 목록을 돌려준다 (고정한 간격은 하나 이상 있어야 한다).
export const parsePinned = (text) => {
    let stored;
    try {
        stored = JSON.parse(text);
    } catch (error) {
        return defaultPinned();
    }
    const pinned = stored && Array.isArray(stored.pinned) ? sortUnits(stored.pinned) : [];
    return pinned.length > 0 ? pinned : defaultPinned();
};

export const loadPinned = () => {
    try {
        return parsePinned(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
        // 저장소를 쓸 수 없는 환경이면 기본 목록으로 시작한다.
        return defaultPinned();
    }
};

export const savePinned = (pinned) => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ pinned }));
    } catch (error) {
        // 저장소를 쓸 수 없으면 이번 방문에만 적용된다.
    }
};
