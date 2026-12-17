"use client";

import { useState } from "react";
import { api } from "@/lib/apiClient";
import type { RequestItem } from "@/lib/types";

/**
 * Fires requests the backend must refuse and shows exactly what came back.
 * Everything goes through the real API; nothing here is mocked. Setup steps
 * create small demo requests as Alice so each scenario has something to act on.
 */

interface Exchange {
  method: string;
  path: string;
  user: string | null;
  body?: unknown;
  status: number;
  response: unknown;
  setup?: string;
}

interface Scenario {
  id: string;
  who: string;
  expectStatus: number;
  expectCode: string;
  run: () => Promise<Exchange>;
}

const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  500: "Internal Server Error",
};

async function send(method: string, path: string, user: string | null, body?: unknown, setup?: string) {
  const r = await api<unknown>(method, path, { user, body });
  const { status, ...response } = r;
  return { method, path, user, body, status, response, setup } satisfies Exchange;
}

async function draft(label: string) {
  const r = await api<RequestItem>("POST", "/api/requests", {
    user: "creator-1",
    body: { title: `Rules demo: ${label}`, description: "Created by the rules panel to set up a scenario." },
  });
  if (!r.data) throw new Error("Setup failed: couldn't create a draft as Alice.");
  return r.data.id;
}

const moveAs = (id: string, user: string, status: string) =>
  api("PATCH", `/api/requests/${id}/status`, { user, body: { status } });

const SCENARIOS: Scenario[] = [
  {
    id: "reviewer-creates",
    who: "Riya, a Reviewer, tries to create a request",
    expectStatus: 403,
    expectCode: "FORBIDDEN_ROLE",
    run: () =>
      send("POST", "/api/requests", "reviewer-1", { title: "Reviewer's own request", description: "Should be refused" }),
  },
  {
    id: "self-approve",
    who: "Alice approves her own submitted request",
    expectStatus: 403,
    expectCode: "FORBIDDEN_ROLE",
    run: async () => {
      const id = await draft("self-approval");
      await moveAs(id, "creator-1", "Submitted");
      return send("PATCH", `/api/requests/${id}/status`, "creator-1", { status: "Approved" }, "Alice created and submitted a request");
    },
  },
  {
    id: "cancel-approved",
    who: "Alice cancels a request Riya already approved",
    expectStatus: 409,
    expectCode: "INVALID_TRANSITION",
    run: async () => {
      const id = await draft("cancel after approval");
      await moveAs(id, "creator-1", "Submitted");
      await moveAs(id, "reviewer-1", "Approved");
      return send("PATCH", `/api/requests/${id}/status`, "creator-1", { status: "Cancelled" }, "Alice submitted a request and Riya approved it");
    },
  },
  {
    id: "other-creator",
    who: "Carlos submits Alice's draft",
    expectStatus: 404,
    expectCode: "NOT_FOUND",
    run: async () => {
      const id = await draft("someone else's draft");
      return send("PATCH", `/api/requests/${id}/status`, "creator-2", { status: "Submitted" }, "Alice created a draft");
    },
  },
  {
    id: "no-user",
    who: "Someone calls the API with no x-user-id header",
    expectStatus: 401,
    expectCode: "UNAUTHENTICATED",
    run: () => send("GET", "/api/requests", null),
  },
  {
    id: "bad-input",
    who: "Alice saves a two-letter title and sets her own status",
    expectStatus: 400,
    expectCode: "VALIDATION_ERROR",
    run: () => send("POST", "/api/requests", "creator-1", { title: "Hi", description: "", status: "Approved" }),
  },
];

function passed(s: Scenario, ex?: Exchange) {
  if (!ex) return undefined;
  const code = (ex.response as { error?: { code?: string } }).error?.code;
  return ex.status === s.expectStatus && code === s.expectCode;
}

export function RulesPanel({ onDataChanged }: { onDataChanged: () => void }) {
  const [results, setResults] = useState<Record<string, Exchange>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  async function runOne(s: Scenario) {
    setRunning(s.id);
    setSelected(s.id);
    setFailure(null);
    try {
      const ex = await s.run();
      setResults((r) => ({ ...r, [s.id]: ex }));
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(null);
    }
  }

  async function runAll() {
    for (const s of SCENARIOS) await runOne(s);
    onDataChanged();
  }

  const ran = SCENARIOS.filter((s) => results[s.id]);
  const ok = ran.filter((s) => passed(s, results[s.id]));
  const current = SCENARIOS.find((s) => s.id === selected);
  const ex = selected ? results[selected] : undefined;

  return (
    <section className="panel rules" aria-labelledby="rules-title">
      <h2 id="rules-title">Try to break the rules</h2>
      <p className="panel-lede">
        Each one sends a real API call the server should refuse. Some set up a demo request as Alice first.
      </p>

      <ul className="rules-list">
        {SCENARIOS.map((s) => {
          const res = results[s.id];
          const p = passed(s, res);
          return (
            <li key={s.id}>
              <button
                className="rule-btn"
                aria-pressed={selected === s.id}
                disabled={running !== null}
                onClick={async () => {
                  await runOne(s);
                  onDataChanged();
                }}
              >
                <span className="who">{s.who}</span>
                <span className="expect">
                  Should get {s.expectStatus} {s.expectCode}
                </span>
                <span className={`result ${res ? (p ? "ok" : "bad") : "idle"}`}>
                  {running === s.id ? "Sending…" : res ? `${res.status} ${p ? "refused" : "unexpected"}` : "Run"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {failure && (
        <div className="notice notice-error" role="alert">
          {failure}
        </div>
      )}

      {current && ex && (
        <div className="exchange" aria-live="polite">
          {ex.setup && <div className="line dim"># Setup: {ex.setup}</div>}
          <div className="line">
            {ex.method} {ex.path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/, (m) => m.slice(0, 8) + "…")}
          </div>
          <div className="line dim">x-user-id: {ex.user ?? "(not sent)"}</div>
          {ex.body !== undefined && <div className="line dim">{JSON.stringify(ex.body)}</div>}
          <div className={`line ${ex.status < 300 ? "status-ok" : "status-err"}`} style={{ marginTop: 8 }}>
            {ex.status} {STATUS_TEXT[ex.status] ?? ""}
          </div>
          <pre>{JSON.stringify(ex.response, null, 2)}</pre>
        </div>
      )}

      <div className="rules-foot">
        <button className="btn btn-small" onClick={runAll} disabled={running !== null}>
          Run all six
        </button>
        {ran.length > 0 && (
          <small role="status">
            {ok.length} of {ran.length} refused as expected
          </small>
        )}
      </div>
    </section>
  );
}
