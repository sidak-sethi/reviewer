"use client";

import { FormEvent, useState } from "react";
import { api, fieldErrors, type ApiError } from "@/lib/apiClient";
import type { RequestItem } from "@/lib/types";

export function ComposeForm({ userId, onCreated }: { userId: string; onCreated: (item: RequestItem) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const fields = fieldErrors(error ?? undefined);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSaved(false);
    // No client-side validation on purpose: the server is the source of truth,
    // and its field errors are shown next to each input.
    const r = await api<RequestItem>("POST", "/api/requests", { user: userId, body: { title, description } });
    setBusy(false);
    if (r.error) return setError(r.error);
    setError(null);
    setTitle("");
    setDescription("");
    setSaved(true);
    onCreated(r.data!);
  }

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <h2>New request</h2>
      <p className="panel-lede">It starts as a draft that only you can see. Submit it when it&apos;s ready for review.</p>

      {saved && (
        <div className="notice notice-ok" role="status">
          Draft saved. Submit it from the list when you&apos;re ready.
        </div>
      )}
      {error && !Object.keys(fields).length && (
        <div className="notice notice-error" role="alert">
          <strong>{error.code}</strong>: {error.message}
        </div>
      )}

      <div className="field">
        <div className="field-row">
          <label htmlFor="title">Title</label>
          <span className="hint count">{title.trim().length}/100</span>
        </div>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What do you need?"
          aria-invalid={!!fields.title}
          aria-describedby={fields.title ? "title-error" : undefined}
        />
        {fields.title && (
          <span id="title-error" className="field-error">
            {fields.title}
          </span>
        )}
      </div>

      <div className="field">
        <div className="field-row">
          <label htmlFor="description">Description</label>
          <span className="hint count">{description.trim().length}/2000</span>
        </div>
        <textarea
          id="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Give the reviewer enough detail to decide"
          aria-invalid={!!fields.description}
          aria-describedby={fields.description ? "description-error" : undefined}
        />
        {fields.description && (
          <span id="description-error" className="field-error">
            {fields.description}
          </span>
        )}
      </div>

      <button className="btn btn-primary" type="submit" disabled={busy}>
        Save draft
      </button>
    </form>
  );
}
