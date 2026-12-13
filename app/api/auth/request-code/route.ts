import { NextRequest, NextResponse } from "next/server";
import { callUpstream } from "../../_lib/upstream";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const email = String(body?.email || "").trim();
  if (!email) return NextResponse.json({ ok: false, message: "Введіть email." }, { status: 400 });

  try {
    const response = await callUpstream("/api/auth/request-code", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    const data = await response.json().catch(() => ({ ok: false, message: "Некоректна відповідь API." }));
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, message: "TravelBook API зараз недоступний." }, { status: 503 });
  }
}
