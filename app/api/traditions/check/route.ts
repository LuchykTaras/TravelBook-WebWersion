import { NextResponse } from "next/server";
import { authorizedFetch } from "../../_lib/upstream";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const response = await authorizedFetch("/api/traditions", { method: "GET" });
    if (!response) return NextResponse.json({ ok: false, authenticated: false }, { status: 401 });
    if (!response.ok) return NextResponse.json({ ok: false, authenticated: response.status !== 401 }, { status: response.status });
    const data = await response.json().catch(() => ({}));
    return NextResponse.json({ ok: true, authenticated: true, serverCount: data?.count ?? 0 });
  } catch {
    return NextResponse.json({ ok: false, message: "TravelBook API недоступний." }, { status: 503 });
  }
}
