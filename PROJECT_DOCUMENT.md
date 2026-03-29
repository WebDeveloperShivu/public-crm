# Headless CRM — Project Document

## 1. Project Overview

A full-stack **Headless CRM starter template** built on a modern TypeScript monorepo. It gives sales teams a clean, fast interface to manage contacts, track deals through a pipeline, and log all customer interactions in a timeline — all powered by a type-safe REST API that can be consumed by any frontend or mobile client.

---

## 2. Goals & Requirements

| # | Requirement | Status |
|---|-------------|--------|
| 1 | JWT-based user registration and login | Done |
| 2 | Contacts CRUD with search and tag filtering | Done |
| 3 | Deals pipeline with Kanban board | Done |
| 4 | Activity logging (notes, calls, emails) | Done |
| 5 | OpenAPI spec + auto-generated client hooks | Done |
| 6 | Clean, minimal professional React UI | Done |
| 7 | Database seeder for demo data | Done |

---

## 3. Architecture

### Monorepo Layout

```
workspace/
├── artifacts/
│   ├── api-server/          Express 5 REST API
│   └── crm-frontend/        React + Vite SPA
├── lib/
│   ├── api-spec/            OpenAPI 3.1 spec + Orval codegen config
│   ├── api-client-react/    Generated React Query hooks (auto, do not edit)
│   ├── api-zod/             Generated Zod validation schemas (auto, do not edit)
│   └── db/                  Drizzle ORM schema + PostgreSQL connection
└── scripts/
    └── src/seed.ts          Database seeder
```

### Technology Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 24, TypeScript 5.9 |
| Package manager | pnpm workspaces |
| API framework | Express 5 |
| Database | PostgreSQL (Drizzle ORM) |
| Validation | Zod v4 + drizzle-zod |
| API contract | OpenAPI 3.1 (Orval codegen) |
| Frontend framework | React 19 + Vite 7 |
| Styling | TailwindCSS v4 + shadcn/ui |
| Data fetching | TanStack Query v5 |
| Routing | Wouter |
| Drag-and-drop | @hello-pangea/dnd |
| Auth | bcryptjs + JWT (jsonwebtoken) |

---

## 4. Database Schema

### `users`
| Column | Type | Notes |
|--------|------|-------|
| id | text (UUID) | PK |
| email | text | Unique |
| password_hash | text | bcrypt |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### `contacts`
| Column | Type | Notes |
|--------|------|-------|
| id | text (UUID) | PK |
| user_id | text | FK → users |
| name | text | |
| email | text | |
| phone | text | Nullable |
| company | text | Nullable |
| tags | text[] | PostgreSQL array |
| deleted_at | timestamptz | Soft delete |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### `deals`
| Column | Type | Notes |
|--------|------|-------|
| id | text (UUID) | PK |
| user_id | text | FK → users |
| contact_id | text | FK → contacts |
| title | text | |
| value | numeric(12,2) | Nullable |
| stage | text | lead / qualified / proposal / negotiation / won / lost |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### `activities`
| Column | Type | Notes |
|--------|------|-------|
| id | text (UUID) | PK |
| user_id | text | FK → users |
| contact_id | text | FK → contacts (nullable) |
| deal_id | text | FK → deals (nullable) |
| type | text | note / call / email |
| body | text | |
| created_at | timestamptz | |

---

## 5. API Endpoints

### Auth (`/api/auth`)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login, returns JWT token |

### Contacts (`/api/contacts`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/contacts` | List contacts (search, tag filter, pagination) |
| POST | `/api/contacts` | Create a contact |
| GET | `/api/contacts/:id` | Get contact detail with deals + recent activities |
| PATCH | `/api/contacts/:id` | Update a contact |
| DELETE | `/api/contacts/:id` | Soft-delete a contact |
| POST | `/api/contacts/:id/tags` | Add tags to a contact |
| GET | `/api/contacts/:id/activities` | Paginated activity list for a contact |

### Deals (`/api/deals`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/deals` | List all deals |
| POST | `/api/deals` | Create a deal |
| GET | `/api/deals/:id` | Get a deal |
| PATCH | `/api/deals/:id` | Update deal (stage, value, title) |
| DELETE | `/api/deals/:id` | Delete a deal |

### Activities (`/api/activities`)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/activities` | Log an activity (note / call / email) |

### Health
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Returns `{ status: "ok" }` |

> All endpoints except `/api/auth/*` and `/api/health` require `Authorization: Bearer <token>` header.

---

## 6. Frontend Pages

| Route | Page | Features |
|-------|------|----------|
| `/` or `/login` | Login | Split-panel layout, email + password form |
| `/register` | Register | Name, email, password with validation |
| `/contacts` | Contacts List | Search bar, tag filter chips, paginated table, Add Contact modal |
| `/contacts/:id` | Contact Detail | Profile card, Active Deals, activity timeline (note/call/email tabs) |
| `/deals` | Kanban Board | 6 stage columns, drag-and-drop cards, Add Deal modal |

---

## 7. Authentication Flow

```
1. POST /api/auth/register  →  returns { token }
2. POST /api/auth/login     →  returns { token }
3. Token stored in React Context (memory only, not localStorage)
4. All API calls include:  Authorization: Bearer <token>
5. Backend validates token with JWT_SECRET env var
```

---

## 8. API Codegen Workflow

The OpenAPI spec drives both the backend validators and the frontend client:

```
lib/api-spec/openapi.yaml
        │
        └─ pnpm --filter @workspace/api-spec run codegen
               │
               ├─ lib/api-client-react/src/generated/api.ts   (React Query hooks)
               └─ lib/api-zod/src/generated/api.zod.ts        (Zod schemas)
```

After modifying the spec, regenerate with:
```bash
pnpm --filter @workspace/api-spec run codegen
```

---

## 9. Running the Project

### Development

```bash
# Install all dependencies
pnpm install

# Push DB schema (first time or after schema changes)
pnpm --filter @workspace/db run push

# Seed the database with demo data
pnpm --filter @workspace/scripts run seed

# Start API server (runs on $PORT)
pnpm --filter @workspace/api-server run dev

# Start React frontend (runs on $PORT)
pnpm --filter @workspace/crm-frontend run dev
```

### Regenerate API client after spec changes

```bash
pnpm --filter @workspace/api-spec run codegen
```

### Production build

```bash
pnpm run build
```

---

## 10. Demo Credentials

After running the seeder:

| Field | Value |
|-------|-------|
| Email | demo@example.com |
| Password | password123 |

**Seed data includes:**
- 5 contacts (Alice Johnson, Bob Smith, Carol Davis, David Park, Elena Russo)
- 6 deals spread across all pipeline stages
- 9 activities (calls, emails, notes) linked to contacts and deals

---

## 11. Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string (auto-provided by Replit) |
| `JWT_SECRET` | Recommended | Secret for signing JWTs (defaults to dev fallback) |
| `SESSION_SECRET` | Yes | Session signing key (Replit secret) |
| `PORT` | Auto | Port for each service (assigned by Replit per artifact) |
