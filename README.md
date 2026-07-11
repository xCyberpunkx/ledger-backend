# Ledger — Backend

NestJS + Prisma + PostgreSQL API for Ledger. See `../ledger-docs` (from
the same delivery) for the full roadmap, backlog, setup, testing, and
deployment guides — this README is just the local quickstart.

## Quickstart
```bash
npm install
cp .env.example .env
docker compose up -d
npx prisma migrate dev --name init
npm run start:dev
```
API at `http://localhost:4000/api/v1`. Health check: `GET /health`.

## Structure
```
src/
  prisma/        # PrismaService + PrismaModule (@Global, injected everywhere)
  health/        # liveness endpoint for deploy platforms
  app.module.ts  # root module — feature modules land here per version
prisma/
  schema.prisma  # full domain model (Org, Membership, Client, Project, ...)
```

## Status
V0 — foundation only. See ROADMAP.md for what's next.
