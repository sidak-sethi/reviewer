import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, requireUser, validationError, withErrors } from "@/lib/http";
import { createRequest, listRequests } from "@/lib/requestService";
import { createRequestSchema } from "@/lib/schemas";
import { STATUSES } from "@/lib/types";

export const dynamic = "force-dynamic";

export const GET = withErrors(async (req) => {
  const user = requireUser(req);
  const parsed = z
    .object({ status: z.enum(STATUSES).optional() })
    .safeParse({ status: req.nextUrl.searchParams.get("status") ?? undefined });
  if (!parsed.success) throw validationError(parsed.error);
  return NextResponse.json({ data: await listRequests(user, parsed.data.status) });
});

export const POST = withErrors(async (req) => {
  const user = requireUser(req);
  const input = await parseBody(req, createRequestSchema);
  return NextResponse.json({ data: await createRequest(user, input) }, { status: 201 });
});
