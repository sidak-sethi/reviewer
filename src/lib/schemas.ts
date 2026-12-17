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
  })
  .strict();

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type ChangeStatusInput = z.infer<typeof changeStatusSchema>;
