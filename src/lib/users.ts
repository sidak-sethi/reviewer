import type { User } from "./types";

/** Seeded users (no signup/login in scope). */
export const USERS: readonly User[] = [
  { id: "creator-1", name: "Alice", role: "Creator" },
  { id: "creator-2", name: "Carlos", role: "Creator" },
  { id: "reviewer-1", name: "Riya", role: "Reviewer" },
];

export const findUser = (id: string) => USERS.find((u) => u.id === id);
