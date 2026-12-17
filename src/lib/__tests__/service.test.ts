import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../errors";
import { changeStatus, createRequest, getRequest, listRequests } from "../requestService";
import { findUser, store } from "../store";
import type { User } from "../types";

const alice = findUser("creator-1") as User;
const carlos = findUser("creator-2") as User;
const riya = findUser("reviewer-1") as User;
const input = { title: "New laptop", description: "Need one for onboarding" };

function expectError(fn: () => unknown, status: number, code: string) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(AppError);
    expect((e as AppError).status).toBe(status);
    expect((e as AppError).code).toBe(code);
    return;
  }
  throw new Error("expected an AppError");
}

beforeEach(() => store.clear());

describe("requestService", () => {
  it("creates requests as Draft", () => {
    const r = createRequest(alice, input);
    expect(r.status).toBe("Draft");
    expect(r.createdBy).toBe("creator-1");
  });

  it("rejects creation by a Reviewer", () => {
    expectError(() => createRequest(riya, input), 403, "FORBIDDEN_ROLE");
  });

  it("runs the happy path Draft -> Submitted -> Approved", () => {
    const r = createRequest(alice, input);
    expect(changeStatus(alice, r.id, "Submitted").status).toBe("Submitted");
    expect(changeStatus(riya, r.id, "Approved").status).toBe("Approved");
  });

  it("returns 409 for an invalid transition and 403 for the wrong role", () => {
    const r = createRequest(alice, input);
    expectError(() => changeStatus(riya, r.id, "Approved"), 404, "NOT_FOUND");
    expectError(() => changeStatus(alice, r.id, "Approved"), 409, "INVALID_TRANSITION");
    changeStatus(alice, r.id, "Submitted");
    expectError(() => changeStatus(alice, r.id, "Approved"), 403, "FORBIDDEN_ROLE");
    changeStatus(riya, r.id, "Approved");
    expectError(() => changeStatus(alice, r.id, "Cancelled"), 409, "INVALID_TRANSITION");
  });

  it("only lets the owner submit or cancel", () => {
    const r = createRequest(alice, input);
    expectError(() => changeStatus(carlos, r.id, "Submitted"), 404, "NOT_FOUND");
    changeStatus(alice, r.id, "Submitted");
    expectError(() => changeStatus(carlos, r.id, "Cancelled"), 404, "NOT_FOUND");
  });

  it("hides drafts from reviewers but shows submitted requests", () => {
    const r = createRequest(alice, input);
    expect(listRequests(riya)).toHaveLength(0);
    expectError(() => getRequest(riya, r.id), 404, "NOT_FOUND");
    changeStatus(alice, r.id, "Submitted");
    expect(listRequests(riya)).toHaveLength(1);
  });
});
