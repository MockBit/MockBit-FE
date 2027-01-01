import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, MessagesSquare } from 'lucide-react';
import { subscribeMarket } from './Exchange/marketSocket';
import { useMarkets } from './Market/MarketContext';
import { CURRENCY_CODE, formatWin, profitClass, withSign } from './format';
import './Home.css';

const Home = () => {
  const navigate = useNavigate();
  // 홈에는 기본 종목의 시세를 보여 준다.
  const { defaultMarket: market } = useMarkets();
  // 실시간 시세: { price, changeRate }
  const [ticker, setTicker] = useState(null);

  useEffect(() => {
    const subscription = subscribeMarket(market.symbol, 'ticker', (data) => {
      setTicker({ price: data.price, changeRate: data.changeRate });
    });
    return () => subscription.close();
  }, [market.symbol]);

  return (
    <div className="container">
      <main className="main-content">
        <motion.h3
            className="title"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
        >
            비트코인 선물거래<br />모의투자의 새로운 기준
        </motion.h3>
        <motion.p className="description"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
        >
            MockBit는 실시간 데이터를 기반으로 한 안전한 모의투자 플랫폼입니다.
            <br></br>
            실전과 동일한 환경에서 리스크 없이 투자 전략을 실험해보세요.
        </motion.p>
        <div className="cta-row">
          <motion.button
            className="cta-button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate('/exchange')}
          >
            모의투자 시작하기 <ArrowUpRight size={20} />
          </motion.button>
          <motion.button
            className="cta-button secondary"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate('/community')}
          >
            <MessagesSquare size={18} /> 커뮤니티 둘러보기
          </motion.button>
        </div>

        <motion.div
          className="price-display"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <span className="price-label">
            {market.symbol}/{CURRENCY_CODE} 현재가
          </span>
          <div className="price-value">
            {ticker ? formatWin(ticker.price, market.priceDecimals) : '불러오는 중...'}
          </div>
          {ticker && (
            <span className={`price-change ${profitClass(ticker.changeRate)}`}>
              전일 대비 {withSign(ticker.changeRate, `${(ticker.changeRate * 100).toFixed(2)}%`)}
            </span>
          )}
        </motion.div>
      </main>
    </div>
  );
};

export default Home;
