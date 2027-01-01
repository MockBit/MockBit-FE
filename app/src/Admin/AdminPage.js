import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchAdminSuggestions } from '../api/admin';
import { AdminGateView } from './AdminParts';
import ReportList from './ReportList';
import StatsPanel from './StatsPanel';
import SuggestionList from './SuggestionList';
import SuspensionList from './SuspensionList';
import useAdminGate from './useAdminGate';
import '../Community/Community.css';
import './Admin.css';

// 관리자 화면의 탭. 탭을 늘리려면 항목만 더하면 된다.
// render는 { newSuggestionCount, setNewSuggestionCount }를 받는다 (읽지 않은 건의 수: 탭 배지와 건의 목록이 같이 쓴다).
const TABS = [
    { value: 'reports', label: '신고', render: () => <ReportList /> },
    { value: 'suspensions', label: '정지', render: () => <SuspensionList /> },
    {
        value: 'suggestions',
        label: '건의',
        render: ({ newSuggestionCount, setNewSuggestionCount }) => (
            <SuggestionList newCount={newSuggestionCount} onNewCount={setNewSuggestionCount} />
        ),
    },
    { value: 'stats', label: '이용 통계', render: () => <StatsPanel /> },
];

// 탭과 그 내용. 관리자 확인이 끝난 뒤에만 그려진다.
const AdminTabs = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const tab = TABS.find((item) => item.value === searchParams.get('tab')) || TABS[0];
    // 아직 읽지 않은 건의 수. 모르면 null.
    const [newSuggestionCount, setNewSuggestionCount] = useState(null);

    // 건의 탭을 열면 목록이 이 수를 알려 준다. 다른 탭에 있을 때만 배지에 쓸 수를 따로 한 번 받는다.
    const needsCount = newSuggestionCount === null && tab.value !== 'suggestions';
    useEffect(() => {
        if (!needsCount) return undefined;
        let cancelled = false;
        fetchAdminSuggestions({ status: 'NEW', size: 1 })
            .then((data) => {
                if (!cancelled) setNewSuggestionCount((count) => (count === null ? data.newCount : count));
            })
            .catch((error) => {
                // 배지는 없어도 화면을 쓸 수 있으니 알림 없이 넘어간다.
                console.error('읽지 않은 건의 수 조회 오류:', error);
            });
        return () => {
            cancelled = true;
        };
    }, [needsCount]);

    return (
        <>
            <div className="community-toolbar">
                <div className="community-tabs" role="tablist" aria-label="관리 항목">
                    {TABS.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            role="tab"
                            aria-selected={tab.value === item.value}
                            className={tab.value === item.value ? 'active' : ''}
                            // 탭을 바꾸면 상태 선택도 처음으로 돌린다. 첫 탭은 주소에 넣지 않는다.
                            onClick={() => setSearchParams(item === TABS[0] ? {} : { tab: item.value })}
                        >
                            {item.label}
                            {item.value === 'suggestions' && newSuggestionCount > 0 && (
                                <span className="admin-count" title="읽지 않은 건의">
                                    {newSuggestionCount.toLocaleString()}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>
            {tab.render({ newSuggestionCount, setNewSuggestionCount })}
        </>
    );
};

// 관리자 화면: /admin (신고 목록), /admin?tab=suspensions (정지 목록), /admin?tab=suggestions (건의),
// /admin?tab=stats (이용 통계). 관리자만 볼 수 있다.
const AdminPage = () => {
    const gate = useAdminGate();

    return (
        <div className="admin-page">
            <h2 className="community-title">관리자</h2>
            <p className="community-note">커뮤니티 신고를 확인해 조치하고, 이용 정지·건의·이용 통계를 봅니다.</p>

            <AdminGateView gate={gate}>
                <AdminTabs />
            </AdminGateView>
        </div>
    );
};

export default AdminPage;
