import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { fetchTradingConfig } from '../api/trading';
import { FALLBACK_MARKETS, FALLBACK_SYMBOL, toMarket } from '../markets';

// 거래 설정을 받기 전이거나 받지 못했을 때 쓰는 값. 유지증거금률을 모르면 예상 청산가를 보여 주지 않는다.
const DEFAULT_TRADING_CONFIG = {
    maintenanceMarginRate: null,
    maxLeverage: 100,
    minOrderPrice: null,
    liquidationWarningRatio: 80,
};

const MarketContext = createContext(null);

// 종목 목록과 거래 설정을 한 번 받아 모든 화면에 나눠 준다.
//   markets: 거래할 수 있는 종목 목록
//   defaultMarket: 종목을 따로 고르지 않았을 때 쓰는 종목
//   getMarket(symbol): 그 종목의 정보. symbol이 없으면 기본 종목, 목록에 없는 종목이면 기본 자릿수로 만든 정보
//   tradingConfig: { maintenanceMarginRate, maxLeverage, minOrderPrice, liquidationWarningRatio }
export const MarketProvider = ({ children }) => {
    const [markets, setMarkets] = useState(FALLBACK_MARKETS);
    const [defaultSymbol, setDefaultSymbol] = useState(FALLBACK_SYMBOL);
    const [tradingConfig, setTradingConfig] = useState(DEFAULT_TRADING_CONFIG);

    useEffect(() => {
        let cancelled = false;
        fetchTradingConfig()
            .then((config) => {
                if (cancelled) return;
                setTradingConfig(config.tradingConfig);
                if (config.markets) setMarkets(config.markets);
                if (config.defaultSymbol) setDefaultSymbol(config.defaultSymbol);
            })
            .catch((error) => console.error('거래 설정 조회 오류:', error));
        return () => {
            cancelled = true;
        };
    }, []);

    const value = useMemo(() => {
        const defaultMarket = markets.find((market) => market.symbol === defaultSymbol) || markets[0];
        const getMarket = (symbol) => {
            if (!symbol) return defaultMarket;
            return markets.find((market) => market.symbol === symbol) || toMarket({ symbol });
        };
        return { markets, defaultMarket, getMarket, tradingConfig };
    }, [markets, defaultSymbol, tradingConfig]);

    return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
};

export const useMarkets = () => useContext(MarketContext);
