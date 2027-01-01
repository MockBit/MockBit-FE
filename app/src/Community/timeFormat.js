// 글을 쓴 시각을 "3분 전"처럼 보여 준다. 일주일이 넘으면 날짜로 쓴다.
export const formatRelativeTime = (value, now = Date.now()) => {
    const time = new Date(value).getTime();
    if (Number.isNaN(time)) return '';

    const minutes = Math.floor(Math.max(0, now - time) / 60000);
    if (minutes < 1) return '방금 전';
    if (minutes < 60) return `${minutes}분 전`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}시간 전`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}일 전`;

    const date = new Date(time);
    const monthDay = `${date.getMonth() + 1}월 ${date.getDate()}일`;
    return date.getFullYear() === new Date(now).getFullYear() ? monthDay : `${date.getFullYear()}년 ${monthDay}`;
};

// 마우스를 올렸을 때 보이는 정확한 시각.
export const formatFullTime = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('ko-KR', { dateStyle: 'long', timeStyle: 'short' });
};
