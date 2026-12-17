import { describe, expect, it } from "vitest";
import { changeStatusSchema, createRequestSchema } from "../schemas";

describe("createRequestSchema", () => {
  it("trims and accepts valid input", () => {
    expect(createRequestSchema.parse({ title: "  Laptop  ", description: " x " })).toEqual({
      title: "Laptop",
      description: "x",
    });
  });

  it("rejects short titles, missing fields and unknown fields", () => {
    expect(createRequestSchema.safeParse({ title: "ab", description: "x" }).success).toBe(false);
    expect(createRequestSchema.safeParse({ title: "Laptop" }).success).toBe(false);
    expect(
      createRequestSchema.safeParse({ title: "Laptop", description: "x", status: "Approved" }).success
    ).toBe(false);
  });
});

describe("changeStatusSchema", () => {
  it("accepts a reason only with Rejected", () => {
    expect(changeStatusSchema.safeParse({ status: "Rejected", reason: "No budget" }).success).toBe(true);
    expect(changeStatusSchema.safeParse({ status: "Approved", reason: "Looks good" }).success).toBe(false);
  });

  it("rejects an empty reason and unknown statuses", () => {
    expect(changeStatusSchema.safeParse({ status: "Rejected", reason: "   " }).success).toBe(false);
    expect(changeStatusSchema.safeParse({ status: "Archived" }).success).toBe(false);
  });
});
