import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../errors";
import { requestRepo } from "../repository";
import { changeStatus, createRequest, getRequest, listRequests } from "../requestService";
import type { User } from "../types";
import { findUser } from "../users";

const alice = findUser("creator-1") as User;
const carlos = findUser("creator-2") as User;
const riya = findUser("reviewer-1") as User;
const input = { title: "New laptop", description: "Need one for onboarding" };

async function expectError(promise: Promise<unknown>, status: number, code: string) {
  const e = await promise.then(
    () => {
      throw new Error("expected an AppError");
    },
    (err: unknown) => err
  );
  expect(e).toBeInstanceOf(AppError);
  expect((e as AppError).status).toBe(status);
  expect((e as AppError).code).toBe(code);
}

beforeEach(() => requestRepo.clear());

describe("requestService", () => {
  it("creates requests as Draft", async () => {
    const r = await createRequest(alice, input);
    expect(r.status).toBe("Draft");
    expect(r.createdBy).toBe("creator-1");
  });

  it("rejects creation by a Reviewer", async () => {
    await expectError(createRequest(riya, input), 403, "FORBIDDEN_ROLE");
  });

  it("runs the happy path Draft -> Submitted -> Approved", async () => {
    const r = await createRequest(alice, input);
    expect((await changeStatus(alice, r.id, "Submitted")).status).toBe("Submitted");
    expect((await changeStatus(riya, r.id, "Approved")).status).toBe("Approved");
  });

  it("returns 409 for an invalid transition and 403 for the wrong role", async () => {
    const r = await createRequest(alice, input);
    await expectError(changeStatus(riya, r.id, "Approved"), 404, "NOT_FOUND");
    await expectError(changeStatus(alice, r.id, "Approved"), 409, "INVALID_TRANSITION");
    await changeStatus(alice, r.id, "Submitted");
    await expectError(changeStatus(alice, r.id, "Approved"), 403, "FORBIDDEN_ROLE");
    await changeStatus(riya, r.id, "Approved");
    await expectError(changeStatus(alice, r.id, "Cancelled"), 409, "INVALID_TRANSITION");
  });

  it("only lets the owner submit or cancel", async () => {
    const r = await createRequest(alice, input);
    await expectError(changeStatus(carlos, r.id, "Submitted"), 404, "NOT_FOUND");
    await changeStatus(alice, r.id, "Submitted");
    await expectError(changeStatus(carlos, r.id, "Cancelled"), 404, "NOT_FOUND");
  });

  it("records every status change in the request history", async () => {
    const r = await createRequest(alice, input);
    await changeStatus(alice, r.id, "Submitted");
    const done = await changeStatus(riya, r.id, "Rejected");
    expect(done.history.map((h) => [h.from, h.to, h.by])).toEqual([
      [null, "Draft", "creator-1"],
      ["Draft", "Submitted", "creator-1"],
      ["Submitted", "Rejected", "reviewer-1"],
    ]);
    expect(done.history[2].role).toBe("Reviewer");
  });

  it("stores an optional rejection reason on the history entry", async () => {
    const r = await createRequest(alice, input);
    await changeStatus(alice, r.id, "Submitted");
    const done = await changeStatus(riya, r.id, "Rejected", "Budget frozen until Q3");
    expect(done.history.at(-1)?.reason).toBe("Budget frozen until Q3");
  });

  it("does not add history when a change is refused", async () => {
    const r = await createRequest(alice, input);
    await expectError(changeStatus(alice, r.id, "Approved"), 409, "INVALID_TRANSITION");
    expect((await getRequest(alice, r.id)).history).toHaveLength(1);
  });

  it("hides drafts from reviewers but shows submitted requests", async () => {
    const r = await createRequest(alice, input);
    expect(await listRequests(riya)).toHaveLength(0);
    await expectError(getRequest(riya, r.id), 404, "NOT_FOUND");
    await changeStatus(alice, r.id, "Submitted");
    expect(await listRequests(riya)).toHaveLength(1);
  });
});
