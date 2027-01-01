// 거래 종목 정보. 종목 하나는 아래 꼴의 객체이고, 화면은 'BTC'를 직접 쓰지 않고 이 객체를 받아 쓴다.
//   { symbol, name, quantityDecimals, priceDecimals }
//   - symbol: BE가 쓰는 종목 코드이자 수량 단위 라벨 (예: "BTC"). 시세·캔들·호가도 이 코드로 받는다.
//   - quantityDecimals: 수량 소수 자릿수, priceDecimals: 가격 소수 자릿수
// 종목 목록은 GET /api/trading/config의 markets로 받는다 (Market/MarketContext.js).

const DEFAULT_QUANTITY_DECIMALS = 8;
const DEFAULT_PRICE_DECIMALS = 0;

const toDecimals = (value, fallback) => (Number.isInteger(value) && value >= 0 ? value : fallback);

// BE의 markets 항목을 종목 객체로 바꾼다. 소수 자릿수는 BE가 주지 않으면 기본값을 쓴다.
export const toMarket = (raw) => ({
    symbol: raw.symbol,
    name: raw.name || raw.symbol,
    quantityDecimals: toDecimals(raw.quantityDecimals, DEFAULT_QUANTITY_DECIMALS),
    priceDecimals: toDecimals(raw.priceDecimals, DEFAULT_PRICE_DECIMALS),
});

// 거래 설정을 받기 전이거나 받지 못했을 때 쓰는 종목 목록과 기본 종목.
export const FALLBACK_SYMBOL = 'BTC';
export const FALLBACK_MARKETS = [toMarket({ symbol: 'BTC', name: '비트코인' })];
