import { NextResponse } from "next/server";
import { callUpstream, clearSession, getRefreshToken } from "../../_lib/upstream";

export async function POST() {
  const refreshToken = await getRefreshToken();
  try {
    if (refreshToken) {
      await callUpstream("/api/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      });
    }
  } finally {
    await clearSession();
  }
  return NextResponse.json({ ok: true });
}
