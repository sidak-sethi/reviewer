import { NextResponse } from "next/server";
import { parseBody, requireUser, withErrors } from "@/lib/http";
import { changeStatus } from "@/lib/requestService";
import { changeStatusSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/requests/:id/status
 * body: { "status": "Submitted" }  or  { "status": "Rejected", "reason": "..." }
 */
export const PATCH = withErrors(async (req, { params }: { params: { id: string } }) => {
  const user = requireUser(req);
  const { status, reason } = await parseBody(req, changeStatusSchema);
  return NextResponse.json({ data: await changeStatus(user, params.id, status, reason) });
});
