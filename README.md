# Request Workflow

[![CI](https://github.com/sidak-sethi/reviewer/actions/workflows/ci.yml/badge.svg)](https://github.com/sidak-sethi/reviewer/actions/workflows/ci.yml)

A small full-stack app (Next.js App Router + TypeScript) where **Creators** draft and submit requests and **Reviewers** approve or reject them. The backend enforces role-based access and a strict status workflow, records an audit trail of every change, and returns structured errors. The UI is a thin client on top of it.

**Live demo:** https://sidak-reviewer.up.railway.app  
**API reference:** https://sidak-reviewer.up.railway.app/docs

![Workspace showing requests with their status history](docs/screenshots/workspace.png)

## Setup

Requires Node.js 18.17+.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Script | What it does |
|--------|--------------|
| `npm test` | Unit tests and API-level tests (Vitest) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build && npm start` | Production build |

No database or other infrastructure is needed. Data lives in memory, starts with a few example requests, and resets when the server restarts.

### Pages

| Path | What's there |
|------|--------------|
| `/` | Landing page: what this is and who built it |
| `/app` | The workspace. Switch between Alice, Carlos and Riya to act as each role |
| `/docs` | API reference, rendered from the OpenAPI spec |
| `/api/openapi.json` | OpenAPI 3.1 description of the API |

## Workflow

```mermaid
stateDiagram-v2
    [*] --> Draft: Creator creates
    Draft --> Submitted: Creator submits
    Draft --> Cancelled: Creator cancels
    Submitted --> Approved: Reviewer approves
    Submitted --> Rejected: Reviewer rejects
    Submitted --> Cancelled: Creator cancels
    Approved --> [*]
    Rejected --> [*]
    Cancelled --> [*]
```

| From      | To        | Allowed role |
|-----------|-----------|--------------|
| Draft     | Submitted | Creator (owner) |
| Draft     | Cancelled | Creator (owner) |
| Submitted | Approved  | Reviewer |
| Submitted | Rejected  | Reviewer |
| Submitted | Cancelled | Creator (owner) |

Everything else is rejected. The table lives in `src/lib/workflow.ts` and is evaluated by one function, `validateTransition(from, to, role)`. The UI builds its action buttons from the same table.

## Try the rules

With `npm run dev` running, these use the seeded requests, so you can paste them as-is. (They change the in-memory data; restart the server to reset it.)

**A Creator approves their own submitted request → 403**

```bash
curl -X PATCH localhost:3000/api/requests/seed-conference/status \
  -H 'x-user-id: creator-1' -H 'Content-Type: application/json' \
  -d '{"status":"Approved"}'
```
```json
{"error":{"code":"FORBIDDEN_ROLE","message":"Only a Reviewer can move a request from Submitted to Approved.","details":{"from":"Submitted","to":"Approved","role":"Creator"}}}
```

**Cancelling an approved request → 409**

```bash
curl -X PATCH localhost:3000/api/requests/seed-laptop/status \
  -H 'x-user-id: creator-1' -H 'Content-Type: application/json' \
  -d '{"status":"Cancelled"}'
```
```json
{"error":{"code":"INVALID_TRANSITION","message":"Cannot move from Approved to Cancelled: Approved is a final status.","details":{"from":"Approved","to":"Cancelled","role":"Creator"}}}
```

**A Reviewer tries to create a request → 403**

```bash
curl -X POST localhost:3000/api/requests \
  -H 'x-user-id: reviewer-1' -H 'Content-Type: application/json' \
  -d '{"title":"My own request","description":"Reviewers cannot create"}'
```
```json
{"error":{"code":"FORBIDDEN_ROLE","message":"Only a Creator can create requests."}}
```

**Bad input → 400 with per-field details**

```bash
curl -X POST localhost:3000/api/requests \
  -H 'x-user-id: creator-1' -H 'Content-Type: application/json' \
  -d '{"title":"Hi","status":"Approved"}'
```
```json
{"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":[
  {"field":"title","message":"title must be at least 3 characters"},
  {"field":"description","message":"description is required"},
  {"field":"(body)","message":"Unrecognized key(s) in object: 'status'"}]}}
```

The workspace has the same idea built in. The **Try to break the rules** panel sends six requests the server must refuse and shows exactly what came back:

<img src="docs/screenshots/rules-panel.png" alt="Rules panel showing six refused requests and a 409 response" width="380">

## Audit trail

Every request carries a `history` array. Creating a request writes the first entry, and each successful status change appends one. Refused changes write nothing.

```json
"history": [
  { "from": null,        "to": "Draft",     "by": "creator-2",  "role": "Creator",  "at": "2026-12-17T13:59:32.860Z" },
  { "from": "Draft",     "to": "Submitted", "by": "creator-2",  "role": "Creator",  "at": "2026-12-17T14:09:32.860Z" },
  { "from": "Submitted", "to": "Rejected",  "by": "reviewer-1", "role": "Reviewer", "at": "2026-12-17T14:39:32.860Z",
    "reason": "IT has spares in storage. Ask them first." }
]
```

The workspace shows this as a timeline on each request.

## Authentication (simulated)

Real auth is out of scope, so the acting user is identified by an `x-user-id` header. Seeded users:

| id           | name   | role     |
|--------------|--------|----------|
| `creator-1`  | Alice  | Creator  |
| `creator-2`  | Carlos | Creator  |
| `reviewer-1` | Riya   | Reviewer |

The workspace's "Acting as" switcher sets this header. The backend never trusts the UI: every rule is checked server-side.

## API

All responses are JSON: `{ "data": ... }` on success, `{ "error": { "code", "message", "details?" } }` on failure. The full reference is at `/docs`.

| Method | Path | Description | Success |
|--------|------|-------------|---------|
| GET    | `/api/users` | List seeded users | 200 |
| POST   | `/api/requests` | Create a draft. Body: `{ title, description }` | 201 |
| GET    | `/api/requests?status=Submitted` | List visible requests (optional filter) | 200 |
| GET    | `/api/requests/:id` | Get one request, with its history | 200 |
| PATCH  | `/api/requests/:id/status` | Change status. Body: `{ "status": "Submitted" }`, or `{ "status": "Rejected", "reason": "..." }` | 200 |
| GET    | `/api/openapi.json` | OpenAPI 3.1 spec | 200 |

| HTTP | `error.code` | When |
|------|--------------|------|
| 400 | `VALIDATION_ERROR` / `INVALID_JSON` | Bad or missing fields, unknown fields, malformed JSON |
| 401 | `UNAUTHENTICATED` | Missing or unknown `x-user-id` |
| 403 | `FORBIDDEN_ROLE` | Role may not perform this action |
| 403 | `FORBIDDEN_OWNER` | Reserved for owner-only actions (see assumptions) |
| 404 | `NOT_FOUND` | Request doesn't exist or isn't visible to you |
| 409 | `INVALID_TRANSITION` | The move isn't allowed from the current status |

## Testing and CI

- **Unit tests** cover the transition table (`workflow.test.ts`), the zod schemas (`schemas.test.ts`) and the service rules (`service.test.ts`).
- **API tests** (`src/app/api/__tests__/api.test.ts`) call the exported route handlers with real `NextRequest` objects. They check the HTTP contract: status codes, the `{ data }` / `{ error }` envelopes and per-field validation details.
- **CI** (`.github/workflows/ci.yml`) runs typecheck, tests and a production build on every push and pull request.

## Assumptions

- **Approved, Rejected and Cancelled are final.** The PRD says a request can be cancelled "if not Approved"; I treat Rejected as final too, since cancelling a rejected request has no meaning.
- **Creators can only act on their own requests**, and only see their own. A Creator who targets someone else's request gets a 404, so its existence isn't leaked. This is why `FORBIDDEN_OWNER` is defined but can't currently be reached through the API.
- **Reviewers see all non-draft requests.** Drafts are private to their author until submitted.
- **Check order:** auth (401) → visibility (404) → valid transition (409) → role (403) → ownership (403). For example, a Creator trying to approve a Submitted request gets 403, while anyone trying to approve a Draft gets 409.
- Only Creators can create requests.
- Title is 3-100 characters, description is 1-2000; both are trimmed and unknown fields are rejected.
- A single `PATCH .../status` endpoint is used for all transitions rather than one endpoint per action.

### Beyond the PRD

These are additions, kept small and optional so the specified behaviour is unchanged:

- **Audit trail** (`history`) on every request.
- **Rejection reason.** `reason` is optional and only accepted with `"status": "Rejected"`; sending it with any other status is a 400.
- **Seed data**, so the demo isn't empty. Tests start with an empty store.

## Design decisions

- **API vs business logic are separated.** Route files only parse input, call the service and return JSON. Rules live in `src/lib`, which has no Next.js dependency and is unit-tested directly.
- **One place for workflow rules.** `workflow.ts` holds the transition table; the UI imports `allowedTargets` from it to decide which buttons to show, so the UI and backend can't drift apart.
- **Structured errors.** Services throw `AppError(status, code, message, details)`; a `withErrors` wrapper turns it into the response shape above.
- **Zod** validates request bodies and the `status` query filter.
- **Storage sits behind an interface.** The service only talks to `RequestRepository` (`src/lib/repository.ts`). It is async even though the in-memory version doesn't need to be, so callers won't change when a real database arrives.

### Swapping in a real database

Write one new class and change one export. A sketch with Prisma:

```ts
export class PrismaRequestRepository implements RequestRepository {
  constructor(private db: PrismaClient) {}
  async list() { return this.db.request.findMany({ include: { history: true } }); }
  async get(id: string) {
    return (await this.db.request.findUnique({ where: { id }, include: { history: true } })) ?? undefined;
  }
  async save(item: RequestItem) { /* upsert the request, insert any new history rows */ }
  async clear() { await this.db.request.deleteMany(); }
}

export const requestRepo: RequestRepository = new PrismaRequestRepository(prisma);
```

`history` would become its own table keyed by request id. The read-check-write in `changeStatus` would also need a transaction or a conditional update (`WHERE status = :from`) so two reviewers can't decide the same request at once. With a single in-memory process that race can't happen, but with a database it can.

### Deployment note

The live demo runs on Railway as a single long-running Node process (`npm run build && npm start`). Data is kept in memory, so it resets to the example requests whenever the service restarts or redeploys. That's expected for this assignment; the repository interface above is where persistence would go.

## Project structure

```
src/
  app/
    page.tsx                  Landing page
    app/page.tsx              Workspace (client)
    docs/page.tsx             API reference, rendered from the spec
    api/users/route.ts
    api/requests/route.ts                 GET list, POST create
    api/requests/[id]/route.ts            GET one
    api/requests/[id]/status/route.ts     PATCH status
    api/openapi.json/route.ts
    api/__tests__/            API-level tests
  components/                 Request slip, timeline, rules panel, etc.
  config/site.ts              Name and links shown on the landing page
  lib/
    workflow.ts               Transition table + validateTransition
    requestService.ts         Business logic
    repository.ts             RequestRepository + in-memory implementation
    schemas.ts                Zod schemas
    openapi.ts                OpenAPI 3.1 spec
    seed.ts, users.ts         Example data and seeded users
    http.ts, errors.ts        Request helpers + error handling
    __tests__/                Unit tests
```
