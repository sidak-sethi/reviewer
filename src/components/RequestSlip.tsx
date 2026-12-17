"use client";

import { FormEvent, useState } from "react";
import type { ApiError } from "@/lib/apiClient";
import { timeAgo, fullTime } from "@/lib/format";
import type { RequestItem, Status, User } from "@/lib/types";
import { allowedTargets } from "@/lib/workflow";
import { FINAL, Stamp, StatusBadge } from "./Status";
import { Timeline } from "./Timeline";

const ACTIONS: Partial<Record<Status, { label: string; className: string }>> = {
  Submitted: { label: "Submit for review", className: "btn-submit" },
  Approved: { label: "Approve", className: "btn-approve" },
  Rejected: { label: "Reject", className: "btn-reject" },
  Cancelled: { label: "Cancel request", className: "" },
};

export type MoveFn = (id: string, status: Status, reason?: string) => Promise<ApiError | null>;

export function RequestSlip({
  item,
  user,
  names,
  justChanged,
  onMove,
}: {
  item: RequestItem;
  user: User;
  names: Record<string, string>;
  justChanged: boolean;
  onMove: MoveFn;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  // The UI reads the same transition table the server enforces.
  const targets = allowedTargets(item.status, user.role);

  async function run(status: Status, why?: string) {
    setBusy(true);
    setError(null);
    const err = await onMove(item.id, status, why);
    setBusy(false);
    if (err) setError(err);
    else {
      setRejecting(false);
      setReason("");
    }
  }

  function onReject(e: FormEvent) {
    e.preventDefault();
    run("Rejected", reason.trim() || undefined);
  }

  const owner = names[item.createdBy] ?? item.createdBy;

  return (
    <li className={`slip s-${item.status}`}>
      <div className="slip-head">
        <h3>{item.title}</h3>
        <StatusBadge status={item.status} />
      </div>
      <p className="slip-desc">{item.description}</p>
      <p className="slip-meta">
        {owner === user.name ? "You" : owner} created this{" "}
        <time dateTime={item.createdAt} title={fullTime(item.createdAt)}>
          {timeAgo(item.createdAt)}
        </time>
      </p>

      {targets.length > 0 && !rejecting && (
        <div className="slip-actions">
          {targets.map((t) => (
            <button
              key={t}
              className={`btn btn-small ${ACTIONS[t]?.className ?? ""}`}
              disabled={busy}
              onClick={() => (t === "Rejected" ? setRejecting(true) : run(t))}
            >
              {ACTIONS[t]?.label ?? t}
            </button>
          ))}
        </div>
      )}

      {rejecting && (
        <form className="reject-form" onSubmit={onReject}>
          <div className="field">
            <div className="field-row">
              <label htmlFor={`reason-${item.id}`}>Reason for rejecting (optional)</label>
              <span className="hint count">{reason.length}/500</span>
            </div>
            <textarea
              id={`reason-${item.id}`}
              value={reason}
              maxLength={500}
              autoFocus
              onChange={(e) => setReason(e.target.value)}
              placeholder="The author sees this in the request's history"
            />
          </div>
          <div className="slip-actions" style={{ marginTop: 0 }}>
            <button className="btn btn-small btn-reject" type="submit" disabled={busy}>
              Reject request
            </button>
            <button className="btn btn-small btn-quiet" type="button" onClick={() => setRejecting(false)}>
              Keep reviewing
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="notice notice-error slip-error" role="alert">
          <strong>{error.code}</strong>: {error.message}
        </div>
      )}

      <Timeline history={item.history} names={names} />

      {FINAL.includes(item.status) && <Stamp status={item.status} land={justChanged} className="slip-stamp" />}
    </li>
  );
}
