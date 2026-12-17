"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import type { RequestItem, Status, User } from "@/lib/types";
import { allowedTargets } from "@/lib/workflow";

interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

async function api<T>(
  path: string,
  userId: string | null,
  init: RequestInit = {}
): Promise<{ data?: T; error?: ApiError }> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(userId ? { "x-user-id": userId } : {}),
    },
  });
  return res.json();
}

const ACTION_LABEL: Partial<Record<Status, string>> = {
  Submitted: "Submit for review",
  Approved: "Approve",
  Rejected: "Reject",
  Cancelled: "Cancel request",
};

function formatError(e: ApiError): string {
  const fields = Array.isArray(e.details)
    ? (e.details as { field: string; message: string }[])
        .map((d) => d.message)
        .join(" · ")
    : "";
  return `${e.code}: ${fields || e.message}`;
}

export default function Home() {
  const [users, setUsers] = useState<User[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<RequestItem[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const user = users.find((u) => u.id === userId) ?? null;

  useEffect(() => {
    api<User[]>("/api/users", null).then((r) => {
      if (r.data) {
        setUsers(r.data);
        setUserId(r.data[0]?.id ?? null);
      }
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const r = await api<RequestItem[]>("/api/requests", userId);
    if (r.data) setItems(r.data);
    else if (r.error) setError(formatError(r.error));
  }, [userId]);

  useEffect(() => {
    setError(null);
    refresh();
  }, [refresh]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const r = await api<RequestItem>("/api/requests", userId, {
      method: "POST",
      body: JSON.stringify({ title, description }),
    });
    if (r.error) return setError(formatError(r.error));
    setTitle("");
    setDescription("");
    refresh();
  }

  async function move(id: string, status: Status) {
    setError(null);
    const r = await api<RequestItem>(`/api/requests/${id}/status`, userId, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (r.error) setError(formatError(r.error));
    refresh();
  }

  return (
    <main className="page">
      <header className="top">
        <h1>Requests</h1>
        <label className="who">
          Acting as
          <select value={userId ?? ""} onChange={(e) => setUserId(e.target.value)}>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role})
              </option>
            ))}
          </select>
        </label>
      </header>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {user?.role === "Creator" && (
        <form className="card form" onSubmit={onCreate}>
          <h2>New draft</h2>
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What do you need?" />
          </label>
          <label>
            Description
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Give the reviewer enough detail to decide"
            />
          </label>
          <button className="primary" type="submit">
            Save draft
          </button>
        </form>
      )}

      <section aria-label="Request list">
        <h2>{user?.role === "Reviewer" ? "Submitted for review" : "Your requests"}</h2>
        {items.length === 0 ? (
          <p className="empty">
            {user?.role === "Reviewer"
              ? "Nothing to review yet. Submitted requests will show up here."
              : "No requests yet. Save a draft above to get started."}
          </p>
        ) : (
          <ul className="list">
            {items.map((i) => {
              const targets = user ? allowedTargets(i.status, user.role) : [];
              return (
                <li key={i.id} className="card item">
                  <div className="row">
                    <h3>{i.title}</h3>
                    <span className={`badge ${i.status}`}>{i.status}</span>
                  </div>
                  <p>{i.description}</p>
                  <small>
                    By {users.find((u) => u.id === i.createdBy)?.name ?? i.createdBy} on{" "}
                    {new Date(i.createdAt).toLocaleString()}
                  </small>
                  {targets.length > 0 && (
                    <div className="actions">
                      {targets.map((t) => (
                        <button key={t} className={t === "Approved" ? "primary" : ""} onClick={() => move(i.id, t)}>
                          {ACTION_LABEL[t] ?? t}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
