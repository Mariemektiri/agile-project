import type { NextRequest } from "next/server";
import { getApiUrl } from "@/lib/api";
import { forwardToApi } from "@/lib/backend-proxy";
import { SESSION_COOKIE } from "@/lib/session";

async function handler(request: NextRequest, ctx: RouteContext<"/backend/[...path]">) {
  const { path } = await ctx.params;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  return forwardToApi(request, path, token, getApiUrl());
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
