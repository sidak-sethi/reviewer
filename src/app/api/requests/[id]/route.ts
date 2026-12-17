import { NextResponse } from "next/server";
import { requireUser, withErrors } from "@/lib/http";
import { getRequest } from "@/lib/requestService";

export const dynamic = "force-dynamic";

export const GET = withErrors(async (req, { params }: { params: { id: string } }) => {
  const user = requireUser(req);
  return NextResponse.json({ data: await getRequest(user, params.id) });
});
