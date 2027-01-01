import React, { useEffect, useRef } from 'react';

// 목록 맨 아래의 "더 보기". 화면에 보이면 스스로 다음 쪽을 불러오고, 눌러서 불러올 수도 있다.
// list는 usePagedList가 돌려준 값이다.
const LoadMore = ({ list }) => {
    const { hasMore, loadingMore, moreError, loadMore } = list;
    const button = useRef(null);

    useEffect(() => {
        const element = button.current;
        // 불러오다 실패한 뒤에는 자동으로 다시 시도하지 않는다 (버튼을 눌러야 한다).
        if (!element || moreError || typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) loadMore();
            },
            { rootMargin: '200px' }
        );
        observer.observe(element);
        return () => observer.disconnect();
        // loadingMore가 끝날 때마다 다시 살핀다: 불러온 뒤에도 버튼이 화면 안에 있으면 이어서 불러온다.
    }, [loadMore, moreError, loadingMore, hasMore]);

    if (!hasMore) return null;

    return (
        <div className="load-more">
            {moreError && (
                <p className="load-more-error" role="alert">
                    {moreError}
                </p>
            )}
            <button ref={button} type="button" className="community-button ghost" disabled={loadingMore} onClick={loadMore}>
                {loadingMore ? '불러오는 중...' : moreError ? '다시 시도' : '더 보기'}
            </button>
        </div>
    );
};

export default LoadMore;
