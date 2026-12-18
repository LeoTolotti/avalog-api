# 🎲 Avalog API

REST API for **Avalog**, a web app to track and analyse sessions of the board game _The Resistance: Avalon_. It manages users, play groups, game sessions and player statistics, with JWT authentication and interactive Swagger docs.

[![CI](https://github.com/LeoTolotti/avalog-api/actions/workflows/ci.yml/badge.svg)](https://github.com/LeoTolotti/avalog-api/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js_20-339933?style=flat-square&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat-square&logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-000000?style=flat-square&logo=fastify&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white)

---

## ✨ Features

- **Auth**: registration and login with hashed passwords (bcrypt) and JWT
- **Users**: profile with nickname and avatar
- **Groups**: create play groups and manage members
- **Games**: register sessions with participants, roles and results
- **Stats**: per-player wins (overall and per faction), most played and best role, recalculated whenever a game is recorded, edited or deleted; leaderboard filterable by faction and role
- **Achievements**: data model for badges
- **Validation & docs**: request/response schemas with Zod, auto-generated Swagger UI

## 🧱 Architecture

```
src/
├─ routes/        # Route definitions, one module per resource
├─ controllers/   # Business logic
├─ schemas/       # Zod schemas (validation + Swagger)
├─ plugins/       # Fastify plugins: JWT auth, Swagger, error handler
├─ lib/           # Prisma client, permission checks, HTTP errors
├─ app.ts         # App factory (used by the server and tests)
└─ server.ts      # Entry point
prisma/
├─ schema.prisma  # Data model
└─ migrations/
```

## 📡 Endpoints

| Resource | Endpoints                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Auth     | `POST /auth/register` · `POST /auth/login`                                                                                            |
| Users    | `GET /users` · `GET /users/:id` · `PUT /users/:id` · `DELETE /users/:id`                                                              |
| Groups   | `GET /groups` · `POST /groups` · `GET/PUT/DELETE /groups/:id` · `GET/POST /groups/:id/members` · `DELETE /groups/:id/members/:userId` |
| Games    | `GET /games` · `POST /games` · `GET/PUT/DELETE /games/:id`                                                                            |
| Stats    | `GET /stats/:userId` · `GET /stats/leaderboard?minGames=&faction=&role=`                                                              |

Full request and response schemas are available in Swagger at `/docs`. `GET /health` returns `{ "status": "ok" }`.

## 🔐 Permissions

All routes except `/auth/*` require a `Bearer` token.

| Action                                | Who can do it                                             |
| ------------------------------------- | --------------------------------------------------------- |
| Edit or delete a user                 | Only that user                                            |
| Create a group                        | Any user (becomes its admin)                              |
| Rename or delete a group, add members | Group admins                                              |
| Remove a member                       | Group admins, or the member themselves (leave)            |
| Register a game                       | Group members; every participant must belong to the group |
| Edit or delete a game                 | Admins of the game's group                                |

## ⚠️ Errors

Errors share one shape: `{ "error": "message" }`, plus `details` for validation errors.

| Status | When                                                                        |
| ------ | --------------------------------------------------------------------------- |
| 400    | Invalid body or params                                                      |
| 401    | Missing or invalid token, wrong email or password                           |
| 403    | Authenticated, but not allowed (see Permissions)                            |
| 404    | Resource not found                                                          |
| 409    | Duplicate (e.g. email already registered) or still referenced by other data |

## 🚀 Getting started

**Requirements:** Node.js 20+, pnpm, Docker.

```bash
git clone https://github.com/LeoTolotti/avalog-api.git
cd avalog-api
pnpm install
```

Copy the example environment file and adjust it if needed:

```bash
cp .env.example .env
```

Start PostgreSQL, run the migrations and start the server:

```bash
docker compose up -d
pnpm db:migrate
pnpm dev
```

- API: `http://localhost:3333`
- Swagger UI: `http://localhost:3333/docs`
- Prisma Studio: `pnpm prisma studio`

### Scripts

| Script                      | What it does                         |
| --------------------------- | ------------------------------------ |
| `pnpm dev`                  | Start in watch mode                  |
| `pnpm build` / `pnpm start` | Compile to `dist/` and run the build |
| `pnpm typecheck`            | TypeScript check                     |
| `pnpm lint` / `pnpm format` | ESLint and Prettier                  |
| `pnpm db:migrate`           | Create and apply migrations (dev)    |
| `pnpm db:deploy`            | Apply migrations (production)        |

## 🧪 Tests

Integration tests use [Vitest](https://vitest.dev) and Fastify's `inject`, against a real PostgreSQL database. They cover authentication, the permission rules above and the main flows for users, groups and games.

```bash
# create a test database once, then apply the migrations to it
docker compose exec postgres createdb -U avalog avalog_test
DATABASE_URL=postgresql://avalog:avalog@localhost:5432/avalog_test pnpm db:deploy

pnpm test
```

GitHub Actions runs lint, format check, typecheck, tests and build on every push.

## 🧠 Technical decisions

- **Fastify + Zod type provider**: one Zod schema per route validates the request, types the handler and generates the Swagger docs, so they can't drift apart.
- **Prisma 7 with the `pg` adapter**: typed queries and versioned migrations; multi-step writes run in transactions.
- **Permissions in one module** (`src/lib/permissions.ts`): routes call `assertGroupAdmin`, `assertSelf`, etc., so access rules are explicit and tested in one place.
- **A single error shape**: a global handler maps validation, Prisma and HTTP errors to `{ error }` without leaking internals.
- **Statistics recomputed from scratch** for the affected players inside the same transaction as the game change, instead of incrementing counters, so edits and deletions can never leave them out of sync.
- **Integration tests against real PostgreSQL** instead of mocking Prisma: the permission rules depend on real queries and constraints.

## ⚠️ Known limitations

- **Achievements** exist in the data model only; there are no endpoints or unlock rules.
- **No pagination** on list endpoints, and the leaderboard is sorted in memory.
- **Any signed-in user can list all users** (with emails), which is fine for a private group app but not for a public one.
- **Stateless JWT for 7 days**: no refresh tokens and no server-side logout or revocation.

## 🔮 Roadmap

- Per-group statistics
- Achievements unlocked automatically from game results
- Pagination on list endpoints
- Refresh tokens and logout

## 📄 License

MIT. See [LICENSE](LICENSE).

---

Built by [Leonardo Tolotti](https://www.linkedin.com/in/leonardotolotti).
