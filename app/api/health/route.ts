import { NextResponse } from "next/server";
import { callUpstream } from "../_lib/upstream";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const response = await callUpstream("/api/health", { method: "GET" });
    const text = await response.text();
    return new NextResponse(text, {
      status: response.status,
      headers: { "content-type": response.headers.get("content-type") || "application/json" },
    });
  } catch {
    return NextResponse.json({ ok: false, message: "TravelBook API недоступний." }, { status: 503 });
  }
}
