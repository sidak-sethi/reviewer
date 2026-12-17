import { describe, expect, it } from "vitest";
import { STATUSES, type Role } from "../types";
import { validateTransition } from "../workflow";

describe("validateTransition", () => {
  it("lets a Creator submit or cancel a draft", () => {
    expect(validateTransition("Draft", "Submitted", "Creator").ok).toBe(true);
    expect(validateTransition("Draft", "Cancelled", "Creator").ok).toBe(true);
  });

  it("lets a Reviewer approve or reject a submitted request", () => {
    expect(validateTransition("Submitted", "Approved", "Reviewer").ok).toBe(true);
    expect(validateTransition("Submitted", "Rejected", "Reviewer").ok).toBe(true);
  });

  it("lets a Creator cancel a submitted request", () => {
    expect(validateTransition("Submitted", "Cancelled", "Creator").ok).toBe(true);
  });

  it("blocks the wrong role with FORBIDDEN_ROLE", () => {
    const r = validateTransition("Submitted", "Approved", "Creator");
    expect(r).toMatchObject({ ok: false, reason: "FORBIDDEN_ROLE" });
    expect(validateTransition("Draft", "Submitted", "Reviewer")).toMatchObject({
      ok: false,
      reason: "FORBIDDEN_ROLE",
    });
  });

  it("blocks approving a draft and cancelling an approved request", () => {
    expect(validateTransition("Draft", "Approved", "Reviewer")).toMatchObject({
      ok: false,
      reason: "INVALID_TRANSITION",
    });
    expect(validateTransition("Approved", "Cancelled", "Creator")).toMatchObject({
      ok: false,
      reason: "INVALID_TRANSITION",
    });
  });

  it("treats Approved, Rejected and Cancelled as final for every role", () => {
    const roles: Role[] = ["Creator", "Reviewer"];
    for (const from of ["Approved", "Rejected", "Cancelled"] as const) {
      for (const to of STATUSES) {
        for (const role of roles) {
          expect(validateTransition(from, to, role).ok).toBe(false);
        }
      }
    }
  });
});
