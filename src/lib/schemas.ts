import { z } from "zod";
import { STATUSES } from "./types";

export const createRequestSchema = z
  .object({
    title: z
      .string({ required_error: "title is required" })
      .trim()
      .min(3, "title must be at least 3 characters")
      .max(100, "title must be at most 100 characters"),
    description: z
      .string({ required_error: "description is required" })
      .trim()
      .min(1, "description is required")
      .max(2000, "description must be at most 2000 characters"),
  })
  .strict();

export const changeStatusSchema = z
  .object({
    status: z.enum(STATUSES, {
      errorMap: () => ({ message: `status must be one of: ${STATUSES.join(", ")}` }),
    }),
    /** Optional note a Reviewer can attach when rejecting. Not part of the PRD. */
    reason: z
      .string()
      .trim()
      .min(1, "reason cannot be empty")
      .max(500, "reason must be at most 500 characters")
      .optional(),
  })
  .strict()
  .refine((b) => b.reason === undefined || b.status === "Rejected", {
    message: "reason is only accepted when status is Rejected",
    path: ["reason"],
  });

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type ChangeStatusInput = z.infer<typeof changeStatusSchema>;
