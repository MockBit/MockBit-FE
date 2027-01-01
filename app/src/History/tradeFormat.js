import { EMPTY } from '../format';

// 매매기록 한 건(GET /api/orders/history의 trades 항목)을 화면 글자로 바꾸는 규칙.
// 투자내역 화면과 거래 화면의 "최근 체결" 탭이 같이 쓴다.
const SIDE_LABELS = { BUY: '진입', SELL: '종료' };
const POSITION_LABELS = { LONG: '롱', SHORT: '숏' };
const ORDER_TYPE_LABELS = { MARKET: '시장가', LIMIT: '지정가', TAKE_PROFIT: '익절', STOP_LOSS: '손절' };

// 구분: 진입 / 종료 / 강제 청산. 강제 청산은 orderType으로, 나머지는 sellOrBuy로 정한다.
// 사용자가 스스로 닫은 것(익절·손절 포함)은 "종료", 거래소가 닫은 것만 "강제 청산"이라 쓴다.
export const tradeSideLabel = (trade) =>
    trade.orderType === 'LIQUIDATION' ? '강제 청산' : SIDE_LABELS[trade.sellOrBuy] || EMPTY;

// 강제 청산은 다른 기록 사이에서 바로 눈에 띄도록 붉은 굵은 글씨로 쓴다.
export const tradeSideClass = (trade) => (trade.orderType === 'LIQUIDATION' ? 'text-liquidation' : '');

// 유형: 시장가 / 지정가 / 익절 / 손절. 강제 청산과 예전 기록(null)은 "-".
export const tradeTypeLabel = (trade) => ORDER_TYPE_LABELS[trade.orderType] || EMPTY;

// 포지션: 롱 / 숏. 예전 강제 청산 기록의 "NONE"은 "-".
export const positionLabel = (position) => POSITION_LABELS[position] || EMPTY;

export const positionClass = (position) => {
    if (position === 'LONG') return 'text-long';
    if (position === 'SHORT') return 'text-short';
    return '';
};
