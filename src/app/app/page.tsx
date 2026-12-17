"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppBar } from "@/components/AppBar";
import { ComposeForm } from "@/components/ComposeForm";
import { RequestSlip, type MoveFn } from "@/components/RequestSlip";
import { RulesPanel } from "@/components/RulesPanel";
import { api } from "@/lib/apiClient";
import { STATUSES, type RequestItem, type Status, type User } from "@/lib/types";

const STORAGE_KEY = "rw.actingAs";

function readStoredUser(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export default function Workspace() {
  const [users, setUsers] = useState<User[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<RequestItem[] | null>(null);
  const [filter, setFilter] = useState<Status | "All">("All");
  const [justChanged, setJustChanged] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const user = users.find((u) => u.id === userId) ?? null;
  const names = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u.name])), [users]);

  useEffect(() => {
    api<User[]>("GET", "/api/users").then((r) => {
      if (!r.data) return setLoadError("Couldn't load users. Is the dev server running?");
      setUsers(r.data);
      const stored = readStoredUser();
      setUserId(r.data.some((u) => u.id === stored) ? stored : r.data[0]?.id ?? null);
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const r = await api<RequestItem[]>("GET", "/api/requests", { user: userId });
    if (r.data) {
      setItems(r.data);
      setLoadError(null);
    } else setLoadError(r.error ? `${r.error.code}: ${r.error.message}` : "Couldn't load requests.");
  }, [userId]);

  useEffect(() => {
    setItems(null);
    setFilter("All");
    refresh();
  }, [refresh]);

  function actAs(id: string) {
    setUserId(id);
    setJustChanged(null);
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* storage unavailable; the choice just won't persist */
    }
  }

  const move: MoveFn = async (id, status, reason) => {
    const r = await api<RequestItem>("PATCH", `/api/requests/${id}/status`, {
      user: userId,
      body: reason ? { status, reason } : { status },
    });
    if (r.error) {
      refresh();
      return r.error;
    }
    setJustChanged(id);
    setItems((prev) => prev?.map((i) => (i.id === id ? r.data! : i)) ?? prev);
    return null;
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: items?.length ?? 0 };
    for (const s of STATUSES) c[s] = items?.filter((i) => i.status === s).length ?? 0;
    return c;
  }, [items]);

  const shown = items?.filter((i) => filter === "All" || i.status === filter) ?? [];
  const isReviewer = user?.role === "Reviewer";
  const waiting = counts.Submitted;

  return (
    <>
      <AppBar current="app">
        <div className="acting">
          <span className="acting-label" id="acting-label">
            Acting as
          </span>
          <div className="persona" role="group" aria-labelledby="acting-label">
            {users.map((u) => (
              <button key={u.id} aria-pressed={u.id === userId} onClick={() => actAs(u.id)}>
                <span className="name">{u.name}</span>
                <span className="role">{u.role}</span>
              </button>
            ))}
          </div>
        </div>
      </AppBar>

      <main className="workspace">
        <aside className="side">
          {user && !isReviewer && (
            <ComposeForm
              key={user.id}
              userId={user.id}
              onCreated={(item) => {
                setJustChanged(null);
                setItems((prev) => [item, ...(prev ?? [])]);
                setFilter("All");
              }}
            />
          )}
          {user && isReviewer && (
            <section className="panel">
              <h2>Reviewing as {user.name}</h2>
              <p className="panel-lede" style={{ marginBottom: 0 }}>
                You see every request once its author submits it. Drafts stay private to the person who wrote them.{" "}
                {waiting > 0
                  ? `${waiting} ${waiting === 1 ? "request is" : "requests are"} waiting for a decision.`
                  : "Nothing is waiting for a decision right now."}
              </p>
            </section>
          )}
          {user && <RulesPanel onDataChanged={refresh} />}
        </aside>

        <section aria-labelledby="list-title">
          <div className="list-head">
            <div>
              <h2 id="list-title">{isReviewer ? "Requests to review" : "Your requests"}</h2>
              <p>
                {isReviewer
                  ? "Approve or reject submitted requests. Earlier decisions stay on the record."
                  : "Drafts, submissions and decisions, newest first."}
              </p>
            </div>
          </div>

          {items && items.length > 0 && (
            <div className="filters" role="group" aria-label="Filter by status">
              {(["All", ...STATUSES] as const)
                // Reviewers never see drafts, so that filter would always be empty.
                .filter((s) => !(isReviewer && s === "Draft"))
                .map((s) => (
                <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>
                  {s}
                  <span className="n">{counts[s]}</span>
                </button>
              ))}
            </div>
          )}

          {loadError && (
            <div className="notice notice-error" role="alert">
              {loadError}
            </div>
          )}

          {items === null && !loadError && <p className="slip-meta">Loading requests…</p>}

          {items && shown.length === 0 && (
            <div className="empty">
              <h3>
                {filter !== "All"
                  ? `No ${filter.toLowerCase()} requests`
                  : isReviewer
                    ? "Nothing to review yet"
                    : "No requests yet"}
              </h3>
              <p>
                {filter !== "All"
                  ? "Pick another status above to see the rest."
                  : isReviewer
                    ? "Switch to Alice or Carlos, submit a draft, then come back here to decide on it."
                    : "Write a title and description on the left and save your first draft."}
              </p>
            </div>
          )}

          {user && shown.length > 0 && (
            <ul className="slips">
              {shown.map((i) => (
                <RequestSlip
                  key={`${user.id}-${i.id}`}
                  item={i}
                  user={user}
                  names={names}
                  justChanged={justChanged === i.id}
                  onMove={move}
                />
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
