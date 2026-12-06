FROM nginx:1.27-alpine

RUN apk add --no-cache openssl \
 && mkdir -p /etc/nginx/self-signed /etc/nginx/trusted \
 && openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
      -keyout /etc/nginx/self-signed/key.pem \
      -out /etc/nginx/self-signed/cert.pem \
      -subj "/CN=localhost" \
      -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
 && chmod 600 /etc/nginx/self-signed/key.pem

COPY --chmod=755 select-certificate.sh /docker-entrypoint.d/15-select-certificate.sh
COPY default.conf.template /etc/nginx/templates/default.conf.template
