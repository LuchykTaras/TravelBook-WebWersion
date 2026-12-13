import { NextRequest, NextResponse } from "next/server";
import { callUpstream, setSession } from "../../_lib/upstream";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const email = String(body?.email || "").trim();
  const code = String(body?.code || "").trim();

  try {
    const response = await callUpstream("/api/auth/verify-code", {
      method: "POST",
      body: JSON.stringify({ email, code, deviceName: "TravelBook Web" }),
    });
    const data = await response.json().catch(() => ({ ok: false, message: "Некоректна відповідь API." }));

    if (response.ok && data?.accessToken && data?.refreshToken) {
      await setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        email: data.email || email,
        accessTokenExpiresAtUtc: data.accessTokenExpiresAtUtc,
        refreshTokenExpiresAtUtc: data.refreshTokenExpiresAtUtc,
      });
      return NextResponse.json({ ok: true, email: data.email || email });
    }

    return NextResponse.json({ ok: false, message: data?.message || "Код не прийнято." }, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, message: "TravelBook API зараз недоступний." }, { status: 503 });
  }
}
