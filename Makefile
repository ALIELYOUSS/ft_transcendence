
.PHONY: up down build re logs ps dbreset

up: .env backend/.env
	docker compose up -d

down:
	docker compose down

build: .env backend/.env
	docker compose up -d --build

re: down build

logs:
	docker compose logs -f

ps:
	docker compose ps

dbreset:
	docker compose down -v

.env:
	cp .env.example .env
	sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$$(openssl rand -hex 16)/" .env

backend/.env:
	cp backend/.env.example backend/.env
	sed -i "s/^ACCESS_TOKEN_SECRET=.*/ACCESS_TOKEN_SECRET=$$(openssl rand -hex 32)/" backend/.env
	sed -i "s/^REFRESH_TOKEN_SECRET=.*/REFRESH_TOKEN_SECRET=$$(openssl rand -hex 32)/" backend/.env
