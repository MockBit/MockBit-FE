import React, { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import LoadMore from '../Community/LoadMore';
import { errorText } from '../Community/errorText';
import { formatFullTime, formatRelativeTime } from '../Community/timeFormat';
import usePagedList from '../Community/usePagedList';
import { fetchAdminReports } from '../api/admin';
import { Chip, REPORT_STATUS_TONES } from './AdminParts';
import { REPORT_STATUSES, REPORT_STATUS_LABELS, TARGET_TYPE_LABELS, pickStatus } from './adminLabels';

const reportKey = (report) => report.id;

const EMPTY_TEXT = {
    PENDING: '처리를 기다리는 신고가 없습니다.',
    RESOLVED: '처리한 신고가 없습니다.',
    DISMISSED: '기각한 신고가 없습니다.',
    ALL: '들어온 신고가 없습니다.',
};

// 신고 목록 (최신순). 상태는 주소의 ?status=로 고른다. 한 건을 누르면 상세 화면으로 간다.
const ReportList = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const status = pickStatus(REPORT_STATUSES, searchParams.get('status'));
    // 처리를 기다리는 신고 수. 목록을 받을 때마다 함께 온다.
    const [pendingCount, setPendingCount] = useState(null);

    const fetchPage = useCallback(
        async (cursor) => {
            const data = await fetchAdminReports({ status, cursor });
            setPendingCount(data.pendingCount);
            return { items: data.reports, nextCursor: data.nextCursor };
        },
        [status]
    );
    const list = usePagedList(fetchPage, reportKey);

    const renderList = () => {
        if (list.status === 'loading') return <div className="community-state">신고를 불러오는 중입니다...</div>;
        if (list.status === 'error') {
            return (
                <div className="community-state" role="alert">
                    <p>{errorText(list.error)}</p>
                    <button type="button" className="community-button ghost" onClick={list.reload}>
                        다시 시도
                    </button>
                </div>
            );
        }
        if (list.items.length === 0) return <div className="community-state">{EMPTY_TEXT[status]}</div>;

        return (
            <>
                <ul className="admin-list">
                    {list.items.map((report) => (
                        <li key={report.id}>
                            <Link to={`/admin/reports/${report.id}`} className="report-row">
                                <span className="report-row-head">
                                    <Chip>{TARGET_TYPE_LABELS[report.targetType] || report.targetType}</Chip>
                                    <strong>{report.reasonLabel}</strong>
                                    <Chip tone={REPORT_STATUS_TONES[report.status]}>
                                        {REPORT_STATUS_LABELS[report.status] || report.status}
                                    </Chip>
                                    {report.targetUserSuspension && <Chip tone="danger">정지 중</Chip>}
                                    <time dateTime={report.createdAt} title={formatFullTime(report.createdAt)}>
                                        {formatRelativeTime(report.createdAt)}
                                    </time>
                                </span>
                                {report.contentSnapshot && <span className="report-row-snapshot">{report.contentSnapshot}</span>}
                                <span className="report-row-meta">
                                    대상 {report.targetUser ? report.targetUser.nickname : '탈퇴한 사용자'} · 받은 신고{' '}
                                    {report.targetUserReportCount.toLocaleString()}건 · 신고자{' '}
                                    {report.reporter ? report.reporter.nickname : '탈퇴한 사용자'}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
                <LoadMore list={list} />
            </>
        );
    };

    return (
        <>
            <div className="admin-filter">
                <div className="community-segment" role="group" aria-label="신고 상태">
                    {REPORT_STATUSES.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={status === option.value}
                            className={status === option.value ? 'active' : ''}
                            // 기본값(대기)은 주소에 넣지 않는다.
                            onClick={() => setSearchParams(option === REPORT_STATUSES[0] ? {} : { status: option.value })}
                        >
                            {option.label}
                            {option.value === 'PENDING' && pendingCount !== null && (
                                <span className="admin-count">{pendingCount.toLocaleString()}</span>
                            )}
                        </button>
                    ))}
                </div>
            </div>
            {renderList()}
        </>
    );
};

export default ReportList;
