import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

const COOKIE = "kasefy_view_sid";

export async function POST(
  _request: Request,
  context: { params: Promise<{ number: string }> },
) {
  const { number } = await context.params;
  const cookieStore = await cookies();
  let sessionKey = cookieStore.get(COOKIE)?.value;
  const responseInit: { headers?: Headers } = {};
  if (!sessionKey || sessionKey.length < 8) {
    sessionKey = crypto.randomUUID();
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const viewerId = typeof claims?.claims?.sub === "string" ? claims.claims.sub : null;

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("record_case_view", {
    p_number: number.toUpperCase(),
    p_session_key: sessionKey,
    p_viewer_auth_id: viewerId,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const response = NextResponse.json(data, responseInit);
  response.cookies.set(COOKIE, sessionKey, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
