import { NextResponse } from "next/server";
import { supabase } from "@/lib/auth";

/**
 * The signed-in teacher's id, or the response to send instead.
 *
 * Returned as a result rather than thrown so each route keeps its own shape,
 * and so a missing Supabase configuration stays distinguishable from a missing
 * session. The first is a 503 an operator has to fix; the second is a 401 the
 * teacher fixes by signing in. Collapsing the two sends whoever is on call
 * hunting for a sign-in bug that is really an unset environment variable.
 *
 * The token is verified against Supabase rather than decoded, so a caller can
 * prove who they are and nothing more.
 */
export type SessionUser =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

export async function signedInUserId(request: Request): Promise<SessionUser> {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();

  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not signed in" }, { status: 401 }),
    };
  }

  // supabase is a stub object when the Supabase env vars are absent
  if (!supabase?.auth?.getUser) {
    console.error("Supabase is not configured; cannot verify the session");
    return {
      ok: false,
      response: NextResponse.json({ error: "Auth is not configured" }, { status: 503 }),
    };
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not signed in" }, { status: 401 }),
    };
  }

  return { ok: true, userId: data.user.id };
}
