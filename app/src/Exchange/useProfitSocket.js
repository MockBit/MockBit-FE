import { useEffect, useRef, useState } from 'react';
import { WS_BASE_URL } from '../config';

// 끊겼을 때 다시 연결하기까지 기다리는 시간. 실패가 이어지면 마지막 값(30초) 간격으로 계속 시도한다.
const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 15000, 30000];

// 손익·알림 웹소켓(/ws/profit). 로그인 쿠키로 사용자를 식별하므로 주소에 쿼리를 붙이지 않는다.
// 메시지의 type이 "NOTIFICATION"이면 onNotification, 그 외(없는 경우 포함)는 onProfit으로 넘긴다.
// 연결이 끊기거나 맺어지지 않을 때마다 onDisconnect, 끊겼다가 다시 이어지면 onReconnect를 부른다.
// 돌려주는 값은 연결 상태: 'idle' | 'connecting' | 'open' | 'reconnecting'
export const useProfitSocket = ({ enabled, onProfit, onNotification, onReconnect, onDisconnect }) => {
    const [status, setStatus] = useState('idle');
    const handlers = useRef({});
    handlers.current = { onProfit, onNotification, onReconnect, onDisconnect };

    useEffect(() => {
        if (!enabled) {
            setStatus('idle');
            return undefined;
        }

        let closed = false;
        let socket = null;
        let retryTimer = null;
        let attempt = 0;
        let everOpened = false;

        const connect = () => {
            socket = new WebSocket(`${WS_BASE_URL}/ws/profit`);

            socket.onopen = () => {
                const isReconnect = everOpened;
                attempt = 0;
                everOpened = true;
                setStatus('open');
                // 끊긴 사이에 놓친 변화가 있을 수 있어 다시 연결되면 알려 준다.
                if (isReconnect && handlers.current.onReconnect) handlers.current.onReconnect();
            };

            socket.onmessage = (event) => {
                let data;
                try {
                    data = JSON.parse(event.data);
                } catch (error) {
                    console.error('손익 웹소켓 메시지 파싱 오류:', error);
                    return;
                }
                if (data && data.type === 'NOTIFICATION') {
                    if (handlers.current.onNotification) handlers.current.onNotification(data);
                } else if (handlers.current.onProfit) {
                    handlers.current.onProfit(data);
                }
            };

            // 오류 뒤에는 항상 close가 따라오므로 재연결은 onclose에서만 잡는다.
            socket.onerror = () => {};

            socket.onclose = () => {
                if (closed) return;
                // 서버가 끊은 이유가 로그인 만료일 수 있으므로 알려 준다.
                if (handlers.current.onDisconnect) handlers.current.onDisconnect();
                const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
                attempt += 1;
                setStatus('reconnecting');
                retryTimer = setTimeout(connect, delay);
            };
        };

        setStatus('connecting');
        connect();

        return () => {
            closed = true;
            clearTimeout(retryTimer);
            if (socket) socket.close();
        };
    }, [enabled]);

    return status;
};
