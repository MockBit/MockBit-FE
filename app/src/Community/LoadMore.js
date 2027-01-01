import React, { useEffect, useRef } from 'react';

// 목록 맨 아래의 "더 보기". list는 usePagedList가 돌려준 값이다.
// auto가 true면 화면에 보일 때 스스로 다음 쪽을 불러온다 (눌러서 불러올 수도 있다).
// 댓글·답글처럼 아래에 다른 내용이 이어지는 목록은 auto를 끄고 눌렀을 때만 불러온다.
const LoadMore = ({ list, auto = true, label = '더 보기', small = false }) => {
    const { hasMore, loadingMore, moreError, loadMore } = list;
    const button = useRef(null);

    useEffect(() => {
        const element = button.current;
        // 불러오다 실패한 뒤에는 자동으로 다시 시도하지 않는다 (버튼을 눌러야 한다).
        if (!auto || !element || moreError || typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) loadMore();
            },
            { rootMargin: '200px' }
        );
        observer.observe(element);
        return () => observer.disconnect();
        // loadingMore가 끝날 때마다 다시 살핀다: 불러온 뒤에도 버튼이 화면 안에 있으면 이어서 불러온다.
    }, [auto, loadMore, moreError, loadingMore, hasMore]);

    if (!hasMore) return null;

    return (
        <div className="load-more">
            {moreError && (
                <p className="load-more-error" role="alert">
                    {moreError}
                </p>
            )}
            <button
                ref={button}
                type="button"
                className={`community-button ghost ${small ? 'small' : ''}`}
                disabled={loadingMore}
                onClick={loadMore}
            >
                {loadingMore ? '불러오는 중...' : moreError ? '다시 시도' : label}
            </button>
        </div>
    );
};

export default LoadMore;
