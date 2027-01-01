// 커뮤니티 피드의 종류와 정렬.
// 선택지를 늘리려면 아래 배열에 항목만 더하면 된다 (화면과 요청이 이 배열을 그대로 따른다).

// 피드 종류. requiresLogin이면 로그인해야 볼 수 있다.
export const FEEDS = [
    { value: 'ALL', label: '전체' },
    { value: 'FOLLOWING', label: '팔로잉', requiresLogin: true },
];

// 정렬. 항목이 하나뿐인 동안에는 화면에 정렬 버튼을 그리지 않는다.
// 인기순이 생기면 { value: 'POPULAR', label: '인기' }를 더한다.
export const SORTS = [{ value: 'LATEST', label: '최신' }];

export const DEFAULT_FEED = FEEDS[0].value;
export const DEFAULT_SORT = SORTS[0].value;

// 주소의 값이 선택지에 없으면 기본값으로 돌린다.
export const pickOption = (options, value) => (options.find((option) => option.value === value) || options[0]).value;
