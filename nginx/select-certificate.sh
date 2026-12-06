#!/bin/sh
set -eu

TRUSTED_DIR=/etc/nginx/trusted
SELF_SIGNED_DIR=/etc/nginx/self-signed
ACTIVE_DIR=/etc/nginx/active

mkdir -p "$ACTIVE_DIR"

if [ -s "$TRUSTED_DIR/localhost.pem" ] && [ -s "$TRUSTED_DIR/localhost-key.pem" ]; then
  ln -sf "$TRUSTED_DIR/localhost.pem" "$ACTIVE_DIR/cert.pem"
  ln -sf "$TRUSTED_DIR/localhost-key.pem" "$ACTIVE_DIR/key.pem"
  echo "select-certificate: using the trusted certificate from nginx/certs"
else
  ln -sf "$SELF_SIGNED_DIR/cert.pem" "$ACTIVE_DIR/cert.pem"
  ln -sf "$SELF_SIGNED_DIR/key.pem" "$ACTIVE_DIR/key.pem"
  echo "select-certificate: no trusted certificate in nginx/certs, using the self-signed one"
fi
