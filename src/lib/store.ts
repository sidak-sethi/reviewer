import type { RequestItem, User } from "./types";

/** Seeded users (no signup/login in scope). */
export const USERS: readonly User[] = [
  { id: "creator-1", name: "Alice", role: "Creator" },
  { id: "creator-2", name: "Carlos", role: "Creator" },
  { id: "reviewer-1", name: "Riya", role: "Reviewer" },
];

/**
 * In-memory storage. Kept on globalThis so Next.js dev hot-reloads
 * don't wipe the data between module reloads.
 */
const g = globalThis as unknown as { __requests?: Map<string, RequestItem> };
const requests = (g.__requests ??= new Map<string, RequestItem>());

export const store = {
  all: () => [...requests.values()],
  get: (id: string) => requests.get(id),
  save: (item: RequestItem) => void requests.set(item.id, item),
  clear: () => requests.clear(),
};

export const findUser = (id: string) => USERS.find((u) => u.id === id);
