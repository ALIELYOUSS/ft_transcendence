FROM nginx:1.27-alpine

# Create a self-signed certificate for "localhost" while the image is built,
# so nobody has to generate one by hand (and no key is ever committed to git).
# Browsers still show a warning for self-signed certificates: accept it once.
RUN apk add --no-cache openssl \
 && mkdir -p /etc/nginx/certs \
 && openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
      -keyout /etc/nginx/certs/nginx-selfsigned.key \
      -out /etc/nginx/certs/nginx-selfsigned.crt \
      -subj "/CN=localhost" \
      -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
 && chmod 600 /etc/nginx/certs/nginx-selfsigned.key

# The official image turns /etc/nginx/templates/*.template into
# /etc/nginx/conf.d/*.conf at startup, filling in environment variables.
COPY default.conf.template /etc/nginx/templates/default.conf.template
