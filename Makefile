COMPOSE   := docker compose
PROJECT   := $(shell basename "$(CURDIR)" | tr '[:upper:]' '[:lower:]')
DB_VOLUME := $(PROJECT)_db_data
ENV_FILES := .env backend/.env
CERT_DIR  := nginx/certs

.DEFAULT_GOAL := help

.PHONY: help env up down build ps logs rmi net re dbreset cert adminer

help:
	@echo "WeMeet - Docker commands"
	@echo ""
	@echo "  make up      start every service in the background"
	@echo "  make down    stop and remove the containers"
	@echo "  make build   rebuild the images and restart the services"
	@echo "  make ps      list the running containers"
	@echo "  make logs    follow the logs of every service"
	@echo "  make rmi     stop the project and remove all its images"
	@echo "  make net     remove the project's Docker networks"
	@echo "  make re      down, rebuild and start again"
	@echo "  make dbreset delete the database volume and start on a fresh database"
	@echo "  make env     create missing .env files from the examples"
	@echo "  make cert    create a browser-trusted localhost certificate with mkcert"
	@echo "  make adminer start the Adminer database UI on http://127.0.0.1:8080"

env: $(ENV_FILES)

.env:
	@cp .env.example .env
	@sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$$(openssl rand -hex 16)/" .env
	@echo "Created .env with a random database password"

backend/.env:
	@cp backend/.env.example backend/.env
	@sed -i "s/^ACCESS_TOKEN_SECRET=.*/ACCESS_TOKEN_SECRET=$$(openssl rand -hex 32)/" backend/.env
	@sed -i "s/^REFRESH_TOKEN_SECRET=.*/REFRESH_TOKEN_SECRET=$$(openssl rand -hex 32)/" backend/.env
	@echo "Created backend/.env with random token secrets (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)"

up: env
	$(COMPOSE) up -d
	@echo "WeMeet is running at https://localhost"

down:
	$(COMPOSE) --profile dev down

build: env
	$(COMPOSE) build
	$(COMPOSE) up -d --force-recreate

ps:
	$(COMPOSE) ps

logs:
	$(COMPOSE) logs -f

rmi:
	$(COMPOSE) --profile dev down --rmi all --remove-orphans

net:
	@networks="$$(docker network ls -q --filter label=com.docker.compose.project=$(PROJECT))"; \
	if [ -n "$$networks" ]; then docker network rm $$networks; else echo "No $(PROJECT) networks to remove"; fi

re: down build

dbreset: env
	@printf "This deletes every row in the $(DB_VOLUME) volume. Continue? [y/N] "; \
	read answer; [ "$$answer" = "y" ] || [ "$$answer" = "Y" ] || { echo "Cancelled"; exit 1; }
	$(COMPOSE) down
	@if docker volume inspect $(DB_VOLUME) >/dev/null 2>&1; then docker volume rm $(DB_VOLUME); else echo "No $(DB_VOLUME) volume to remove"; fi
	$(COMPOSE) up -d --build
	@echo "Fresh database ready: migrations run when the backend starts"

adminer: env
	$(COMPOSE) --profile dev up -d adminer
	@echo "Adminer: http://127.0.0.1:$${ADMINER_PORT:-8080} (server: db)"

cert:
	@command -v mkcert >/dev/null 2>&1 || { echo "mkcert is not installed: sudo apt install mkcert libnss3-tools"; exit 1; }
	mkcert -install
	@mkdir -p $(CERT_DIR)
	mkcert -cert-file $(CERT_DIR)/localhost.pem -key-file $(CERT_DIR)/localhost-key.pem localhost 127.0.0.1 ::1
	@chmod 644 $(CERT_DIR)/localhost.pem $(CERT_DIR)/localhost-key.pem
	@if docker compose ps -q nginx 2>/dev/null | grep -q .; then $(COMPOSE) restart nginx; fi
	@echo "Trusted certificate ready: restart the browser and open https://localhost"
