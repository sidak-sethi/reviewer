import { NextRequest, NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { AppError } from "./errors";
import { findUser } from "./store";
import type { User } from "./types";

/** Resolve the acting user from the `x-user-id` header (simulated auth). */
export function requireUser(req: NextRequest): User {
  const id = req.headers.get("x-user-id");
  if (!id) {
    throw new AppError(401, "UNAUTHENTICATED", "Missing x-user-id header.");
  }
  const user = findUser(id);
  if (!user) {
    throw new AppError(401, "UNAUTHENTICATED", `Unknown user "${id}".`);
  }
  return user;
}

/** Parse a JSON body and validate it with a zod schema. */
export async function parseBody<S extends ZodTypeAny>(
  req: NextRequest,
  schema: S
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new AppError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw validationError(result.error);
  return result.data;
}

export function validationError(err: ZodError) {
  return new AppError(
    400,
    "VALIDATION_ERROR",
    "Request validation failed.",
    err.issues.map((i) => ({ field: i.path.join(".") || "(body)", message: i.message }))
  );
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<NextResponse>;

/** Wraps a route handler and converts thrown errors into structured responses. */
export function withErrors<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof AppError) {
        return NextResponse.json(
          { error: { code: e.code, message: e.message, details: e.details } },
          { status: e.status }
        );
      }
      console.error(e);
      return NextResponse.json(
        { error: { code: "INTERNAL_ERROR", message: "Unexpected server error." } },
        { status: 500 }
      );
    }
  };
}
