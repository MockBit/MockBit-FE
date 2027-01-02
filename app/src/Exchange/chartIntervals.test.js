import {
    DEFAULT_INTERVAL,
    INTERVALS,
    STORAGE_KEY,
    defaultPinned,
    intervalLabel,
    loadPinned,
    parsePinned,
    savePinned,
    sortUnits,
} from './chartIntervals';

const DEFAULT_PINNED = ['1', '15', '60', '240', '1440', 'week'];

afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
});

test('간격은 짧은 것부터 11개이고 서버 값과 표시가 짝지어져 있다', () => {
    expect(INTERVALS.map(({ unit, label }) => `${unit}=${label}`)).toEqual([
        '1=1분',
        '3=3분',
        '5=5분',
        '10=10분',
        '15=15분',
        '30=30분',
        '60=1시간',
        '240=4시간',
        '1440=일',
        'week=주',
        'month=월',
    ]);
    expect(intervalLabel('week')).toBe('주');
});

test('거래 화면은 일봉으로 열리고, 처음에는 1분·15분·1시간·4시간·일·주가 고정돼 있다', () => {
    expect(DEFAULT_INTERVAL).toBe('1440');
    expect(intervalLabel(DEFAULT_INTERVAL)).toBe('일');
    expect(defaultPinned()).toEqual(DEFAULT_PINNED);
});

test('sortUnits는 아는 값만 목록 순서로, 겹치지 않게 돌려준다', () => {
    expect(sortUnits(['month', '1', 'week', '1', '2', 15, '15'])).toEqual(['1', '15', 'week', 'month']);
    expect(sortUnits([])).toEqual([]);
});

describe('parsePinned', () => {
    test('저장한 고정 목록을 목록 순서로 읽는다', () => {
        expect(parsePinned('{"pinned":["month","5"]}')).toEqual(['5', 'month']);
    });

    test('함께 저장된 다른 값(예전에 기억하던 고른 간격)은 무시한다', () => {
        expect(parsePinned('{"selected":"week","pinned":["3","10"]}')).toEqual(['3', '10']);
    });

    test.each([
        ['저장한 적이 없을 때', null],
        ['빈 글', ''],
        ['JSON이 아닌 글', '{pinned'],
        ['객체가 아닌 값', '"1440"'],
        ['숫자', '15'],
        ['null', 'null'],
        ['고정 목록이 없는 객체', '{"selected":"5"}'],
        ['고정 목록이 배열이 아닌 객체', '{"pinned":"1"}'],
        ['빈 고정 목록', '{"pinned":[]}'],
        ['아는 값이 하나도 없는 고정 목록', '{"pinned":["2","120"]}'],
    ])('%s에는 기본 고정 목록을 쓴다', (name, text) => {
        expect(parsePinned(text)).toEqual(DEFAULT_PINNED);
    });

    test('모르는 간격과 문자열이 아닌 값은 버린다', () => {
        expect(parsePinned('{"pinned":["1","120","1s","week","week",3]}')).toEqual(['1', 'week']);
    });
});

describe('브라우저 저장소', () => {
    test('저장한 고정 목록을 다시 읽는다', () => {
        savePinned(['3', '10']);
        expect(JSON.parse(localStorage.getItem(STORAGE_KEY))).toEqual({ pinned: ['3', '10'] });
        expect(loadPinned()).toEqual(['3', '10']);
    });

    test('저장한 적이 없으면 기본 고정 목록으로 시작한다', () => {
        expect(loadPinned()).toEqual(DEFAULT_PINNED);
    });

    test('저장소를 읽을 수 없어도 기본 고정 목록으로 시작한다', () => {
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('저장소를 쓸 수 없음');
        });
        expect(loadPinned()).toEqual(DEFAULT_PINNED);
    });

    test('저장소에 쓸 수 없어도 오류 없이 넘어간다', () => {
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('저장소가 가득 참');
        });
        expect(() => savePinned(DEFAULT_PINNED)).not.toThrow();
    });
});
