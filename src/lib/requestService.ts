import { randomUUID } from "node:crypto";
import { AppError } from "./errors";
import { requestRepo } from "./repository";
import type { CreateRequestInput } from "./schemas";
import type { RequestItem, Status, User } from "./types";
import { validateTransition } from "./workflow";

/** Creators see their own requests; Reviewers see everything except drafts. */
function canView(user: User, item: RequestItem): boolean {
  return user.role === "Creator"
    ? item.createdBy === user.id
    : item.status !== "Draft";
}

async function load(user: User, id: string): Promise<RequestItem> {
  const item = await requestRepo.get(id);
  // 404 (not 403) when not visible so we don't leak that it exists.
  if (!item || !canView(user, item)) {
    throw new AppError(404, "NOT_FOUND", `Request ${id} not found.`);
  }
  return item;
}

export async function createRequest(user: User, input: CreateRequestInput): Promise<RequestItem> {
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
    history: [{ from: null, to: "Draft", by: user.id, role: user.role, at: now }],
  };
  await requestRepo.save(item);
  return item;
}

export async function listRequests(user: User, status?: Status): Promise<RequestItem[]> {
  return (await requestRepo.list())
    .filter((i) => canView(user, i) && (!status || i.status === status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getRequest(user: User, id: string): Promise<RequestItem> {
  return load(user, id);
}

export async function changeStatus(
  user: User,
  id: string,
  target: Status,
  reason?: string
): Promise<RequestItem> {
  const item = await load(user, id);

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

  const now = new Date().toISOString();
  const updated: RequestItem = {
    ...item,
    status: target,
    updatedAt: now,
    history: [
      ...item.history,
      {
        from: item.status,
        to: target,
        by: user.id,
        role: user.role,
        at: now,
        ...(reason ? { reason } : {}),
      },
    ],
  };
  await requestRepo.save(updated);
  return updated;
}
