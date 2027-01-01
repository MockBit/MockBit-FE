import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import PositionCard from './PositionCard';
import OpenOrdersTable from './OpenOrdersTable';
import RecentTradesTable from './RecentTradesTable';

// 차트 아래 탭: market 종목의 포지션 / 미체결 주문 / 최근 체결
const AccountTabs = ({
    market,
    isLoggedIn,
    position,
    pendingOrders,
    recentTrades,
    warningRatio,
    socketStatus,
    onClosePosition,
    onEditTpSl,
    onCancelOrder,
}) => {
    const [activeTab, setActiveTab] = useState('position');

    const tabs = [
        { key: 'position', label: '포지션', count: position ? 1 : 0 },
        { key: 'orders', label: '미체결 주문', count: pendingOrders.length },
        { key: 'trades', label: '최근 체결', count: null },
    ];

    const renderContent = () => {
        if (!isLoggedIn) {
            return (
                <p className="account-empty">
                    로그인 후 포지션과 주문을 확인할 수 있습니다. <Link to="/login">로그인하기</Link>
                </p>
            );
        }
        if (activeTab === 'position') {
            return (
                <PositionCard
                    market={market}
                    position={position}
                    warningRatio={warningRatio}
                    onClose={onClosePosition}
                    onEditTpSl={onEditTpSl}
                />
            );
        }
        if (activeTab === 'orders') return <OpenOrdersTable orders={pendingOrders} onCancel={onCancelOrder} />;
        return <RecentTradesTable trades={recentTrades} />;
    };

    return (
        <div className="account-tabs">
            <div className="account-tab-list" role="tablist" aria-label="내 거래 정보">
                {tabs.map((tab) => (
                    <button
                        key={tab.key}
                        role="tab"
                        aria-selected={activeTab === tab.key}
                        className={`account-tab ${activeTab === tab.key ? 'active' : ''}`}
                        onClick={() => setActiveTab(tab.key)}
                    >
                        {tab.label}
                        {isLoggedIn && tab.count !== null && <span className="account-tab-count">{tab.count}</span>}
                    </button>
                ))}
                {isLoggedIn && socketStatus === 'reconnecting' && (
                    <span className="socket-status" role="status">
                        실시간 연결이 끊겨 다시 연결하는 중입니다
                    </span>
                )}
            </div>
            <div className="account-tab-panel" role="tabpanel">
                {renderContent()}
            </div>
        </div>
    );
};

export default AccountTabs;
