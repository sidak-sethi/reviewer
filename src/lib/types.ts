export type Role = "Creator" | "Reviewer";

export const STATUSES = [
  "Draft",
  "Submitted",
  "Approved",
  "Rejected",
  "Cancelled",
] as const;
export type Status = (typeof STATUSES)[number];

export interface User {
  id: string;
  name: string;
  role: Role;
}

/** One status change, recorded every time a request moves. */
export interface HistoryEntry {
  /** null for the entry written when the request is created. */
  from: Status | null;
  to: Status;
  /** id of the user who made the change */
  by: string;
  role: Role;
  at: string;
  /** Optional note, only ever set on a move to Rejected. */
  reason?: string;
}

export interface RequestItem {
  id: string;
  title: string;
  description: string;
  status: Status;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  /** Audit trail, oldest first. Append-only. */
  history: HistoryEntry[];
}
