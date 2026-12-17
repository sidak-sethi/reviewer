# Request Workflow

A small full-stack app (Next.js App Router + TypeScript) where **Creators** draft and submit requests and **Reviewers** approve or reject them. The backend enforces role-based access and a strict status workflow; the UI is a thin client on top of it.

## Setup

Requires Node.js 18.17+.

```bash
npm install
npm run dev        # http://localhost:3000
```

Other scripts: `npm test` (unit tests), `npm run typecheck`, `npm run build && npm start`.

No database or other infrastructure is needed. Data lives in memory and resets when the server restarts.

## Workflow

```
Draft ──► Submitted ──► Approved   (final)
  │           ├───────► Rejected   (final)
  │           └───────► Cancelled  (final)
  └───────────────────► Cancelled  (final)
```

| From      | To        | Allowed role |
|-----------|-----------|--------------|
| Draft     | Submitted | Creator (owner) |
| Draft     | Cancelled | Creator (owner) |
| Submitted | Approved  | Reviewer |
| Submitted | Rejected  | Reviewer |
| Submitted | Cancelled | Creator (owner) |

Everything else is rejected. The table lives in `src/lib/workflow.ts` and is evaluated by one function, `validateTransition(from, to, role)`.

## Authentication (simulated)

Real auth is out of scope, so the acting user is identified by an `x-user-id` header. Seeded users:

| id           | name   | role     |
|--------------|--------|----------|
| `creator-1`  | Alice  | Creator  |
| `creator-2`  | Carlos | Creator  |
| `reviewer-1` | Riya   | Reviewer |

The UI has an "Acting as" dropdown that sets this header. The backend never trusts the UI: every rule is checked server-side.

## API

All responses are JSON: `{ "data": ... }` on success, `{ "error": { "code", "message", "details?" } }` on failure.

| Method | Path | Description | Success |
|--------|------|-------------|---------|
| GET    | `/api/users` | List seeded users | 200 |
| POST   | `/api/requests` | Create a draft. Body: `{ title, description }` | 201 |
| GET    | `/api/requests?status=Submitted` | List visible requests (optional filter) | 200 |
| GET    | `/api/requests/:id` | Get one request | 200 |
| PATCH  | `/api/requests/:id/status` | Change status. Body: `{ "status": "Submitted" }` | 200 |

| HTTP | `error.code` | When |
|------|--------------|------|
| 400 | `VALIDATION_ERROR` / `INVALID_JSON` | Bad or missing fields, unknown fields, malformed JSON |
| 401 | `UNAUTHENTICATED` | Missing or unknown `x-user-id` |
| 403 | `FORBIDDEN_ROLE` | Role may not perform this action |
| 403 | `FORBIDDEN_OWNER` | Reserved for owner-only actions (see note below) |
| 404 | `NOT_FOUND` | Request doesn't exist or isn't visible to you |
| 409 | `INVALID_TRANSITION` | The move isn't allowed from the current status |

Example:

```bash
# Create a draft
curl -X POST localhost:3000/api/requests -H 'x-user-id: creator-1' \
  -H 'Content-Type: application/json' \
  -d '{"title":"New laptop","description":"For the new hire"}'

# Submit it
curl -X PATCH localhost:3000/api/requests/<id>/status -H 'x-user-id: creator-1' \
  -H 'Content-Type: application/json' -d '{"status":"Submitted"}'

# Approve it as the reviewer
curl -X PATCH localhost:3000/api/requests/<id>/status -H 'x-user-id: reviewer-1' \
  -H 'Content-Type: application/json' -d '{"status":"Approved"}'

# Invalid: cancel an approved request -> 409 INVALID_TRANSITION
curl -X PATCH localhost:3000/api/requests/<id>/status -H 'x-user-id: creator-1' \
  -H 'Content-Type: application/json' -d '{"status":"Cancelled"}'
```

## Assumptions

- **Approved, Rejected and Cancelled are final.** The PRD says a request can be cancelled "if not Approved"; I treat Rejected as final too, since cancelling a rejected request has no meaning.
- **Creators can only act on their own requests**, and only see their own. A Creator who targets someone else's request gets a 404 so its existence isn't leaked.
- **Reviewers see all non-draft requests.** Drafts are private to their author until submitted.
- **Check order:** auth (401) → visibility (404) → valid transition (409) → role (403) → ownership (403). For example, a Creator trying to approve a Submitted request gets 403, while anyone trying to approve a Draft gets 409.
- Only Creators can create requests.
- Title is 3-100 characters, description is 1-2000; both are trimmed and unknown fields are rejected.
- A single `PATCH .../status` endpoint is used for all transitions rather than one endpoint per action.

## Design decisions

- **API vs business logic are separated.** Route files only parse input, call the service and return JSON. Rules live in `src/lib`, which has no Next.js dependency and is unit-tested directly.
- **One place for workflow rules.** `workflow.ts` holds the transition table; the UI imports `allowedTargets` from it to decide which buttons to show, so the UI and backend can't drift apart.
- **Structured errors.** Services throw `AppError(status, code, message, details)`; a `withErrors` wrapper turns it into the response shape above.
- **Zod** validates both request bodies and the `status` query filter.
- **In-memory store** sits behind a tiny `store` module, so swapping in a database only touches that file and the service.

## Project structure

```
src/
  app/
    page.tsx, layout.tsx, globals.css        UI
    api/users/route.ts
    api/requests/route.ts                    GET list, POST create
    api/requests/[id]/route.ts               GET one
    api/requests/[id]/status/route.ts        PATCH status
  lib/
    workflow.ts          transition table + validateTransition
    requestService.ts    business logic
    schemas.ts           zod schemas
    store.ts             in-memory storage + seeded users
    http.ts, errors.ts   request helpers + error handling
    __tests__/           vitest unit tests
```
