# Checkout Store

Single-product checkout flow paid by credit card through an external payment gateway (sandbox).

| Folder      | Stack                                                        |
| ----------- | ------------------------------------------------------------ |
| `backend/`  | NestJS + TypeScript, PostgreSQL (TypeORM), Hexagonal + ROP   |
| `frontend/` | React + Vite + TypeScript, Redux Toolkit, mobile-first CSS   |

> Work in progress — this README is completed feature by feature.

## Local development

```bash
docker compose up -d          # PostgreSQL on localhost:5432
cd backend && cp .env.example .env && npm install && npm run start:dev
cd frontend && cp .env.example .env && npm install && npm run dev
```
