/**
 * API-level tests: these call the exported route handlers with real
 * NextRequest objects, so they check the HTTP contract (status codes,
 * response envelope, error shape) rather than the service functions.
 */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { requestRepo } from "@/lib/repository";
import { GET as getOne } from "../requests/[id]/route";
import { PATCH as patchStatus } from "../requests/[id]/status/route";
import { GET as list, POST as create } from "../requests/route";
import { GET as listUsers } from "../users/route";

type Init = { user?: string; body?: unknown; raw?: string; method?: string };

function req(path: string, { user, body, raw, method = "GET" }: Init = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (user) headers["x-user-id"] = user;
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers,
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
}

async function json(resPromise: Promise<Response> | Response) {
  const res = await resPromise;
  return { status: res.status, body: await res.json() };
}

const noCtx = {} as never;
const ctx = (id: string) => ({ params: { id } });

async function createDraft(user = "creator-1") {
  const r = await json(
    create(req("/api/requests", { method: "POST", user, body: { title: "New laptop", description: "For onboarding" } }), noCtx)
  );
  return r.body.data as { id: string; status: string };
}

async function move(id: string, user: string | undefined, body: unknown) {
  return json(patchStatus(req(`/api/requests/${id}/status`, { method: "PATCH", user, body }), ctx(id)));
}

function expectError(r: { status: number; body: any }, status: number, code: string) {
  expect(r.status).toBe(status);
  expect(r.body.data).toBeUndefined();
  expect(r.body.error).toMatchObject({ code, message: expect.any(String) });
}

beforeEach(() => requestRepo.clear());

describe("GET /api/users", () => {
  it("returns the seeded users", async () => {
    const r = await json(listUsers());
    expect(r.status).toBe(200);
    expect(r.body.data.map((u: { id: string }) => u.id)).toEqual(["creator-1", "creator-2", "reviewer-1"]);
  });
});

describe("POST /api/requests", () => {
  it("creates a Draft and returns 201 with the data envelope", async () => {
    const r = await json(
      create(req("/api/requests", { method: "POST", user: "creator-1", body: { title: "  Laptop ", description: "x" } }), noCtx)
    );
    expect(r.status).toBe(201);
    expect(r.body.data).toMatchObject({ title: "Laptop", status: "Draft", createdBy: "creator-1" });
    expect(r.body.data.history).toHaveLength(1);
  });

  it("returns 400 VALIDATION_ERROR with per-field details", async () => {
    const r = await json(
      create(req("/api/requests", { method: "POST", user: "creator-1", body: { title: "ab", extra: 1 } }), noCtx)
    );
    expectError(r, 400, "VALIDATION_ERROR");
    const fields = r.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(["title", "description"]));
  });

  it("returns 400 INVALID_JSON for a malformed body", async () => {
    const r = await json(create(req("/api/requests", { method: "POST", user: "creator-1", raw: "{nope" }), noCtx));
    expectError(r, 400, "INVALID_JSON");
  });

  it("returns 401 when the x-user-id header is missing or unknown", async () => {
    const body = { title: "Laptop", description: "x" };
    expectError(await json(create(req("/api/requests", { method: "POST", body }), noCtx)), 401, "UNAUTHENTICATED");
    expectError(
      await json(create(req("/api/requests", { method: "POST", user: "mallory", body }), noCtx)),
      401,
      "UNAUTHENTICATED"
    );
  });

  it("returns 403 FORBIDDEN_ROLE when a Reviewer creates", async () => {
    const r = await json(
      create(req("/api/requests", { method: "POST", user: "reviewer-1", body: { title: "Laptop", description: "x" } }), noCtx)
    );
    expectError(r, 403, "FORBIDDEN_ROLE");
  });
});

describe("GET /api/requests", () => {
  it("filters by status and validates the filter", async () => {
    const a = await createDraft();
    await createDraft();
    await move(a.id, "creator-1", { status: "Submitted" });

    const submitted = await json(list(req("/api/requests?status=Submitted", { user: "creator-1" }), noCtx));
    expect(submitted.status).toBe(200);
    expect(submitted.body.data).toHaveLength(1);

    const bad = await json(list(req("/api/requests?status=Archived", { user: "creator-1" }), noCtx));
    expectError(bad, 400, "VALIDATION_ERROR");
  });
});

describe("GET /api/requests/:id", () => {
  it("returns 200 for the owner and 404 for anyone who can't see it", async () => {
    const d = await createDraft();
    expect((await json(getOne(req(`/api/requests/${d.id}`, { user: "creator-1" }), ctx(d.id)))).status).toBe(200);
    expectError(await json(getOne(req(`/api/requests/${d.id}`, { user: "creator-2" }), ctx(d.id))), 404, "NOT_FOUND");
    expectError(await json(getOne(req(`/api/requests/${d.id}`, { user: "reviewer-1" }), ctx(d.id))), 404, "NOT_FOUND");
    expectError(await json(getOne(req(`/api/requests/nope`, { user: "creator-1" }), ctx("nope"))), 404, "NOT_FOUND");
  });
});

describe("PATCH /api/requests/:id/status", () => {
  it("runs the full workflow and returns history", async () => {
    const d = await createDraft();
    expect((await move(d.id, "creator-1", { status: "Submitted" })).status).toBe(200);
    const r = await move(d.id, "reviewer-1", { status: "Approved" });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe("Approved");
    expect(r.body.data.history.map((h: { to: string }) => h.to)).toEqual(["Draft", "Submitted", "Approved"]);
  });

  it("returns 409 INVALID_TRANSITION with from/to/role details", async () => {
    const d = await createDraft();
    await move(d.id, "creator-1", { status: "Submitted" });
    await move(d.id, "reviewer-1", { status: "Approved" });
    const r = await move(d.id, "creator-1", { status: "Cancelled" });
    expectError(r, 409, "INVALID_TRANSITION");
    expect(r.body.error.details).toEqual({ from: "Approved", to: "Cancelled", role: "Creator" });
  });

  it("returns 403 FORBIDDEN_ROLE when a Creator approves their own request", async () => {
    const d = await createDraft();
    await move(d.id, "creator-1", { status: "Submitted" });
    expectError(await move(d.id, "creator-1", { status: "Approved" }), 403, "FORBIDDEN_ROLE");
  });

  it("returns 403 FORBIDDEN_ROLE when a Reviewer cancels", async () => {
    const d = await createDraft();
    await move(d.id, "creator-1", { status: "Submitted" });
    expectError(await move(d.id, "reviewer-1", { status: "Cancelled" }), 403, "FORBIDDEN_ROLE");
  });

  it("returns 404 when another Creator targets the request", async () => {
    const d = await createDraft();
    expectError(await move(d.id, "creator-2", { status: "Submitted" }), 404, "NOT_FOUND");
  });

  it("returns 400 for an unknown status or a reason on a non-reject", async () => {
    const d = await createDraft();
    expectError(await move(d.id, "creator-1", { status: "Archived" }), 400, "VALIDATION_ERROR");
    expectError(await move(d.id, "creator-1", { status: "Submitted", reason: "hi" }), 400, "VALIDATION_ERROR");
  });

  it("stores a rejection reason", async () => {
    const d = await createDraft();
    await move(d.id, "creator-1", { status: "Submitted" });
    const r = await move(d.id, "reviewer-1", { status: "Rejected", reason: "Over budget" });
    expect(r.status).toBe(200);
    expect(r.body.data.history.at(-1)).toMatchObject({ to: "Rejected", reason: "Over budget", by: "reviewer-1" });
  });

  it("returns 401 without a user before doing anything else", async () => {
    const d = await createDraft();
    expectError(await move(d.id, undefined, { status: "Submitted" }), 401, "UNAUTHENTICATED");
  });
});

describe("GET /api/openapi.json", () => {
  it("documents every route the app serves", async () => {
    const { GET: spec } = await import("../openapi.json/route");
    const r = await json(spec());
    expect(r.status).toBe(200);
    expect(Object.keys(r.body.paths).sort()).toEqual([
      "/api/requests",
      "/api/requests/{id}",
      "/api/requests/{id}/status",
      "/api/users",
    ]);
  });
});
