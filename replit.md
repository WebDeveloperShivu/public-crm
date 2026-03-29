# Headless CRM — Workspace

## Overview

A full-stack Headless CRM starter template built as a pnpm monorepo. Features JWT authentication, contacts CRUD with tags/search, a Kanban deals pipeline, and activity logging with a timeline UI.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec → React Query hooks + Zod schemas)
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui
- **State management**: TanStack Query (React Query v5)
- **Routing**: Wouter
- **Drag-and-drop**: @hello-pangea/dnd (Kanban board)
- **Build**: esbuild (CJS bundle for API server)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (port from $PORT env)
│   └── crm-frontend/       # React + Vite frontend
├── lib/
│   ├── api-spec/           # OpenAPI spec (openapi.yaml) + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks (from Orval)
│   ├── api-zod/            # Generated Zod schemas (from Orval)
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json      # Shared TS options
├── tsconfig.json           # Root TS project references
└── package.json
```

## Key Features

### Authentication
- `POST /api/auth/register` — register with email + password (bcrypt hashed)
- `POST /api/auth/login` — returns JWT token
- JWT stored in React Context (memory only, not localStorage)
- `requireAuth` middleware validates Bearer tokens via `JWT_SECRET` env var

### Contacts (`/api/contacts`)
- Full CRUD with pagination
- Full-text search across name/email/company
- Tag filtering (PostgreSQL array)
- Soft deletes (`deletedAt`)
- `GET /api/contacts/:id` — returns contact with associated deals + recentActivities (last 5)
- `GET /api/contacts/:id/activities` — paginated activity list for a contact

### Deals (`/api/deals`)
- Kanban stages: lead → qualified → proposal → negotiation → won → lost
- `PATCH /api/deals/:id` — update stage (triggers optimistic UI update in frontend)
- Linked to contacts via `contactId`

### Activities (`/api/activities`)
- Types: note, call, email
- `POST /api/activities` with `{ contactId, type, body }` (or `dealId`)
- Displayed in activity timeline on contact detail page

## Frontend Pages

| Route | Component | Description |
|-------|-----------|-------------|
| `/` or `/login` | `pages/login.tsx` | Login page (split layout) |
| `/register` | `pages/register.tsx` | Registration page |
| `/contacts` | `pages/contacts/index.tsx` | Contact list with search + tag filter chips |
| `/contacts/:id` | `pages/contacts/detail.tsx` | Contact detail: info, deals, activity feed |
| `/deals` | `pages/deals/index.tsx` | Kanban board with drag-and-drop |

## Auth Pattern in Frontend

```tsx
const { headers } = useAuthHeaders(); // { Authorization: 'Bearer <token>' }
// Query hooks:
const { data } = useListContacts(params, { request: { headers } });
// Mutation hooks (request passed at hook init time):
const createContact = useCreateContact({ request: { headers } });
createContact.mutate({ data: { name, email } });
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` (composite: true). Run typechecks from root:
- `pnpm run typecheck` — `tsc --build --emitDeclarationOnly`
- `pnpm run build` — typecheck + build all packages

## Database

- PostgreSQL via `DATABASE_URL` environment variable (auto-provided by Replit)
- Tables: `users`, `contacts`, `deals`, `activities`
- Push schema changes: `pnpm --filter @workspace/db run push`

## API Codegen

After modifying `lib/api-spec/openapi.yaml`, regenerate:
```bash
pnpm --filter @workspace/api-spec run codegen
```
This updates both `lib/api-client-react/src/generated/` and `lib/api-zod/src/generated/`.

## Demo Data

Demo user: `demo@example.com` / `password123`

Pre-seeded contacts: Alice Johnson (Acme Corp), Bob Smith (TechCo), Carol Davis (Global Firm)  
Pre-seeded deals: Enterprise License (proposal), SaaS Subscription (qualified), Consulting (negotiation)
