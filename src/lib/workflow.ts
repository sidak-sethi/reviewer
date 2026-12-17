import type { Role, Status } from "./types";

/**
 * Single source of truth for the workflow.
 * Each rule says: moving from -> to is allowed, and only for `role`.
 */
interface Rule {
  from: Status;
  to: Status;
  role: Role;
}

export const TRANSITIONS: readonly Rule[] = [
  { from: "Draft", to: "Submitted", role: "Creator" },
  { from: "Draft", to: "Cancelled", role: "Creator" },
  { from: "Submitted", to: "Approved", role: "Reviewer" },
  { from: "Submitted", to: "Rejected", role: "Reviewer" },
  { from: "Submitted", to: "Cancelled", role: "Creator" },
];

export type TransitionCheck =
  | { ok: true }
  | {
      ok: false;
      reason: "INVALID_TRANSITION" | "FORBIDDEN_ROLE";
      message: string;
    };

/**
 * Centralized status transition validation.
 * 1) Is the move valid in the workflow at all?  -> INVALID_TRANSITION (409)
 * 2) Is this role allowed to perform it?        -> FORBIDDEN_ROLE (403)
 */
export function validateTransition(
  from: Status,
  to: Status,
  role: Role
): TransitionCheck {
  const matches = TRANSITIONS.filter((r) => r.from === from && r.to === to);

  if (matches.length === 0) {
    const allowed = TRANSITIONS.filter((r) => r.from === from).map((r) => r.to);
    return {
      ok: false,
      reason: "INVALID_TRANSITION",
      message:
        allowed.length === 0
          ? `Cannot move from ${from} to ${to}: ${from} is a final status.`
          : `Cannot move from ${from} to ${to}. Allowed next statuses: ${[
              ...new Set(allowed),
            ].join(", ")}.`,
    };
  }

  if (!matches.some((r) => r.role === role)) {
    const needed = matches.map((r) => r.role).join(" or ");
    return {
      ok: false,
      reason: "FORBIDDEN_ROLE",
      message: `Only a ${needed} can move a request from ${from} to ${to}.`,
    };
  }

  return { ok: true };
}

/** Targets a given role may move a request to from `status` (used by the UI). */
export function allowedTargets(status: Status, role: Role): Status[] {
  return TRANSITIONS.filter((r) => r.from === status && r.role === role).map(
    (r) => r.to
  );
}
