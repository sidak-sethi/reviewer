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

export interface RequestItem {
  id: string;
  title: string;
  description: string;
  status: Status;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
