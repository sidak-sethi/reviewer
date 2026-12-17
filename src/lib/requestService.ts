import { randomUUID } from "node:crypto";
import { AppError } from "./errors";
import { store } from "./store";
import type { CreateRequestInput } from "./schemas";
import type { RequestItem, Status, User } from "./types";
import { validateTransition } from "./workflow";

/** Creators see their own requests; Reviewers see everything except drafts. */
function canView(user: User, item: RequestItem): boolean {
  return user.role === "Creator"
    ? item.createdBy === user.id
    : item.status !== "Draft";
}

function load(user: User, id: string): RequestItem {
  const item = store.get(id);
  // 404 (not 403) when not visible so we don't leak that it exists.
  if (!item || !canView(user, item)) {
    throw new AppError(404, "NOT_FOUND", `Request ${id} not found.`);
  }
  return item;
}

export function createRequest(user: User, input: CreateRequestInput): RequestItem {
  if (user.role !== "Creator") {
    throw new AppError(403, "FORBIDDEN_ROLE", "Only a Creator can create requests.");
  }
  const now = new Date().toISOString();
  const item: RequestItem = {
    id: randomUUID(),
    title: input.title,
    description: input.description,
    status: "Draft",
    createdBy: user.id,
    createdAt: now,
    updatedAt: now,
  };
  store.save(item);
  return item;
}

export function listRequests(user: User, status?: Status): RequestItem[] {
  return store
    .all()
    .filter((i) => canView(user, i) && (!status || i.status === status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getRequest(user: User, id: string): RequestItem {
  return load(user, id);
}

export function changeStatus(user: User, id: string, target: Status): RequestItem {
  const item = load(user, id);

  const check = validateTransition(item.status, target, user.role);
  if (!check.ok) {
    throw new AppError(
      check.reason === "INVALID_TRANSITION" ? 409 : 403,
      check.reason,
      check.message,
      { from: item.status, to: target, role: user.role }
    );
  }

  // Creator actions (submit / cancel) are limited to the request's owner.
  if (user.role === "Creator" && item.createdBy !== user.id) {
    throw new AppError(403, "FORBIDDEN_OWNER", "You can only change your own requests.");
  }

  const updated: RequestItem = {
    ...item,
    status: target,
    updatedAt: new Date().toISOString(),
  };
  store.save(updated);
  return updated;
}
