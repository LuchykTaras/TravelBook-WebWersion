import { NextResponse } from "next/server";
import { authorizedFetch, clearSession, getEmailCookie } from "../../_lib/upstream";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const response = await authorizedFetch("/api/auth/me", { method: "GET" });
    if (!response || !response.ok) {
      if (response?.status === 401) await clearSession();
      return NextResponse.json({ authenticated: false });
    }
    const data = await response.json();
    return NextResponse.json({ authenticated: true, email: data?.email || await getEmailCookie() });
  } catch {
    return NextResponse.json({ authenticated: false, temporary: true }, { status: 503 });
  }
}
