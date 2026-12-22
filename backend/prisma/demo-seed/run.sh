#!/bin/sh
# Fill the running project (make up) with demo accounts, posts, blogs and slots.
set -e
cd "$(dirname "$0")/../../.."
docker compose exec -T backend rm -rf /app/prisma/demo-seed
docker compose cp backend/prisma/demo-seed backend:/app/prisma/demo-seed
docker compose exec -T backend node prisma/demo-seed/seed-demo.mjs
