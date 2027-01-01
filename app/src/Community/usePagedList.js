import { useCallback, useEffect, useRef, useState } from 'react';

const EMPTY_STATE = { status: 'loading', items: [], nextCursor: null, error: null, loadingMore: false, moreError: '' };

// cursor로 이어 받는 목록 (글, 팔로워 등).
// fetchPage(cursor)는 { items, nextCursor }를 돌려준다. nextCursor가 null이면 마지막 쪽이다.
// fetchPage가 바뀌면(탭이나 대상 사용자가 바뀌면) 처음부터 다시 받는다. 그러니 useCallback으로 고정해서 넘긴다.
// keyOf는 항목의 고유 값. 이어 받은 쪽에 이미 있는 항목이 섞여 오면 걸러 낸다.
// enabled가 false면 받지 않는다 (로그인이 필요한 목록을 로그아웃 상태에서 열었을 때).
const usePagedList = (fetchPage, keyOf, enabled = true) => {
    const [state, setState] = useState(EMPTY_STATE);
    const [reloadCount, setReloadCount] = useState(0);
    // 가장 최근 요청의 번호. 늦게 도착한 예전 응답을 버리는 데 쓴다.
    const latest = useRef(0);
    const stateRef = useRef(state);
    stateRef.current = state;

    useEffect(() => {
        latest.current += 1;
        const ticket = latest.current;
        setState(EMPTY_STATE);
        if (!enabled) return;

        fetchPage(null)
            .then((page) => {
                if (latest.current !== ticket) return;
                setState({ ...EMPTY_STATE, status: 'ready', items: page.items, nextCursor: page.nextCursor });
            })
            .catch((error) => {
                if (latest.current !== ticket) return;
                console.error('목록 조회 오류:', error);
                setState({ ...EMPTY_STATE, status: 'error', error });
            });
    }, [fetchPage, enabled, reloadCount]);

    const loadMore = useCallback(() => {
        const { status, nextCursor, loadingMore } = stateRef.current;
        if (status !== 'ready' || !nextCursor || loadingMore) return;

        const ticket = latest.current;
        setState((prev) => ({ ...prev, loadingMore: true, moreError: '' }));
        fetchPage(nextCursor)
            .then((page) => {
                if (latest.current !== ticket) return;
                setState((prev) => {
                    const known = new Set(prev.items.map(keyOf));
                    const fresh = page.items.filter((item) => !known.has(keyOf(item)));
                    return { ...prev, items: [...prev.items, ...fresh], nextCursor: page.nextCursor, loadingMore: false };
                });
            })
            .catch((error) => {
                if (latest.current !== ticket) return;
                console.error('목록 더 보기 오류:', error);
                setState((prev) => ({
                    ...prev,
                    loadingMore: false,
                    moreError: error.status ? error.message : '서버에 연결하지 못했습니다.',
                }));
            });
    }, [fetchPage, keyOf]);

    const reload = useCallback(() => setReloadCount((count) => count + 1), []);

    // 받아 둔 목록을 고친다 (좋아요 반영, 글 삭제, 새 글 넣기). update는 (items) => items.
    const updateItems = useCallback((update) => {
        setState((prev) => ({ ...prev, items: update(prev.items) }));
    }, []);

    return { ...state, hasMore: Boolean(state.nextCursor), loadMore, reload, updateItems };
};

export default usePagedList;
