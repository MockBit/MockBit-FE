import { formatFullTime } from '../Community/timeFormat';

// 관리자 화면에서 쓰는 이름표와 글 만들기.

// 신고 목록의 상태 탭. value는 GET /api/admin/reports의 status.
export const REPORT_STATUSES = [
    { value: 'PENDING', label: '대기' },
    { value: 'RESOLVED', label: '처리됨' },
    { value: 'DISMISSED', label: '기각' },
    { value: 'ALL', label: '전체' },
];

// 정지 목록의 상태 탭. value는 GET /api/admin/suspensions의 status.
export const SUSPENSION_STATUSES = [
    { value: 'ACTIVE', label: '진행 중' },
    { value: 'ALL', label: '전체' },
];

// 건의 목록의 상태 탭. value는 GET /api/admin/suggestions의 status.
export const SUGGESTION_STATUSES = [
    { value: 'NEW', label: '읽지 않음' },
    { value: 'READ', label: '읽음' },
    { value: 'ALL', label: '전체' },
];

export const REPORT_STATUS_LABELS = { PENDING: '대기', RESOLVED: '처리됨', DISMISSED: '기각' };
export const TARGET_TYPE_LABELS = { POST: '글', COMMENT: '댓글', USER: '사용자' };
export const DECISION_LABELS = {
    DISMISS: '기각',
    DELETE_CONTENT: '글·댓글만 삭제',
    SUSPEND_TEMPORARY: '일시 정지',
    SUSPEND_PERMANENT: '영구 정지',
};
export const SUSPENSION_TYPE_LABELS = { TEMPORARY: '일시 정지', PERMANENT: '영구 정지' };

// 주소의 값이 선택지에 없으면 첫 번째 선택지로 돌린다.
export const pickStatus = (options, value) => (options.find((option) => option.value === value) || options[0]).value;

// 정지 기간: "2027년 1월 1일 오후 3:00 ~ 2027년 1월 8일 오후 3:00", 영구 정지는 끝이 "기한 없음".
export const suspensionPeriod = (suspension) =>
    `${formatFullTime(suspension.startsAt)} ~ ${suspension.endsAt ? formatFullTime(suspension.endsAt) : '기한 없음'}`;

// 새 정지가 예전 정지를 대체하면 서버가 예전 정지를 해제 처리하고, 그 해제 시각이 새 정지의 시작 시각과 같다.
// 시각을 적는 자릿수가 달라도 같은 것으로 보도록 1초까지는 같은 시각으로 친다.
const SAME_MOMENT_MS = 1000;

const timeOf = (value) => (value ? new Date(value).getTime() : null);

// 정지의 지금 상태: 진행 중, 기한이 지나 끝남(만료), 새 정지로 대체됨, 관리자가 해제함.
// others는 같은 사용자의 다른 정지들 (대체되었는지 알아보는 데 쓴다). 모르면 넘기지 않는다.
export const suspensionState = (suspension, others = []) => {
    if (suspension.active) return { label: '진행 중', tone: 'danger' };
    const endsAt = timeOf(suspension.endsAt);
    const liftedAt = timeOf(suspension.liftedAt);
    // 기한이 이미 끝난 정지는 나중에 해제 기록이 찍혀도 만료로 본다.
    if (endsAt !== null && endsAt <= (liftedAt === null ? Date.now() : liftedAt)) return { label: '만료', tone: 'muted' };
    // 해제 기록도 없고 기한도 남았는데 끝난 정지 (서버 규칙으로는 나오지 않는다)
    if (liftedAt === null) return { label: '종료', tone: 'muted' };
    const replaced = others.some(
        (other) => other.id !== suspension.id && Math.abs(timeOf(other.startsAt) - liftedAt) < SAME_MOMENT_MS
    );
    return { label: replaced ? '새 정지로 대체됨' : '해제됨', tone: 'muted' };
};
