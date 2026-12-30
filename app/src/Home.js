import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { subscribeUpbit } from './Exchange/upbit';
import { profitClass, withSign } from './format';
import './Home.css';

const FEATURES = [
  { title: '실시간 시세', description: '업비트 BTC/KRW 체결가로 차트와 손익이 움직입니다.' },
  { title: '롱 · 숏 레버리지', description: '지정가와 시장가로 진입하고, 익절·손절가를 걸어 둘 수 있습니다.' },
  { title: '수수료 없는 모의 자금', description: '예수금이 부족하면 광고를 보고 충전해 다시 도전하세요.' },
];

const Home = () => {
  const navigate = useNavigate();
  // 업비트 시세: { price, changeRate }
  const [ticker, setTicker] = useState(null);

  useEffect(() => {
    const ws = subscribeUpbit('ticker', (data) => {
      setTicker({ price: data.trade_price, changeRate: data.signed_change_rate });
    });
    return () => ws.close();
  }, []);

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
        <motion.button
          className="cta-button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => navigate('/exchange')}
        >
          모의투자 시작하기 <ArrowUpRight size={20} />
        </motion.button>

        <motion.div
          className="price-display"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <span className="price-label">BTC/KRW 현재가</span>
          <div className="price-value">
            {ticker ? `${ticker.price.toLocaleString('ko-KR')} 원` : '불러오는 중...'}
          </div>
          {ticker && (
            <span className={`price-change ${profitClass(ticker.changeRate)}`}>
              전일 대비 {withSign(ticker.changeRate, `${(ticker.changeRate * 100).toFixed(2)}%`)}
            </span>
          )}
        </motion.div>

        <ul className="feature-list">
          {FEATURES.map((feature) => (
            <li key={feature.title}>
              <strong>{feature.title}</strong>
              <span>{feature.description}</span>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
};

export default Home;
