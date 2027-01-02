# MockBit 화면 이미지: Caddy가 화면 파일을 내주고 /api와 /ws를 백엔드로 넘긴다 (Caddyfile 참고).
#
# 화면은 이미지 안에서 빌드하지 않는다. 먼저 app에서 npm run build로 app/build를 만든 뒤 이미지를 빌드한다.
# RUN 없이 COPY만 써서, amd64와 arm64 이미지를 에뮬레이션 없이 함께 만들 수 있다.
#
# 포트는 80, 443(443/udp 포함)이고, 인증서는 /data에, Caddy 설정은 /config에 쌓인다 (기준 이미지의 기본값).
FROM caddy:2.11-alpine

COPY Caddyfile /etc/caddy/Caddyfile
COPY app/build /srv

EXPOSE 80 443 443/udp
