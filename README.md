# INVIDIA Backend

Express + TypeScript + Prisma + Socket.IO

## Scripts

- `npm run dev` — development (tsx)
- `npm run build` — compile TypeScript → `dist/`
- `npm start` — run production (`node dist/index.js`)

## Render

| Field | Value |
|-------|--------|
| Root Directory | *(leave empty)* |
| Build Command | `npm install && npx prisma generate && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

### Environment variables (Render dashboard)

- `NODE_ENV` = `production`
- `JWT_SECRET` = long random string
- `FRONTEND_URL` = your Netlify origin (https://….netlify.app)
- `DATABASE_URL` = PostgreSQL connection string (optional but recommended)
- `OPENAI_API_KEY` = optional

Never commit `.env` with real secrets.
