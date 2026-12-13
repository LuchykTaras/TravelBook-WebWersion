import { cookies } from "next/headers";

const API_BASE = (process.env.TRAVELBOOK_API_URL || "https://travelbook-api-19wb.onrender.com").replace(/\/$/, "");
const COOKIE = {
  access: "tb_access",
  refresh: "tb_refresh",
  email: "tb_email",
};

const secure = process.env.NODE_ENV === "production";

export async function callUpstream(path: string, init?: RequestInit) {
  return fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "content-type": "application/json",
      ...(init?.headers || {}),
    },
  });
}

export async function setSession(data: {
  accessToken: string;
  refreshToken?: string;
  email?: string;
  accessTokenExpiresAtUtc?: string;
  refreshTokenExpiresAtUtc?: string;
}) {
  const store = await cookies();
  const accessMaxAge = data.accessTokenExpiresAtUtc
    ? Math.max(60, Math.floor((Date.parse(data.accessTokenExpiresAtUtc) - Date.now()) / 1000))
    : 900;

  store.set(COOKIE.access, data.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: accessMaxAge,
  });

  if (data.refreshToken) {
    const refreshMaxAge = data.refreshTokenExpiresAtUtc
      ? Math.max(60, Math.floor((Date.parse(data.refreshTokenExpiresAtUtc) - Date.now()) / 1000))
      : 60 * 60 * 24 * 30;
    store.set(COOKIE.refresh, data.refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: refreshMaxAge,
    });
  }

  if (data.email) {
    store.set(COOKIE.email, data.email, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
}

export async function clearSession() {
  const store = await cookies();
  for (const name of Object.values(COOKIE)) {
    store.set(name, "", { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 0 });
  }
}

export async function getAccessToken() {
  return (await cookies()).get(COOKIE.access)?.value || null;
}

export async function getRefreshToken() {
  return (await cookies()).get(COOKIE.refresh)?.value || null;
}

export async function getEmailCookie() {
  return (await cookies()).get(COOKIE.email)?.value || null;
}

export async function refreshAccessToken() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;

  const response = await callUpstream("/api/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    if (response.status === 401) await clearSession();
    return null;
  }

  const data = await response.json();
  if (!data?.accessToken) return null;

  await setSession({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    email: data.email,
    accessTokenExpiresAtUtc: data.accessTokenExpiresAtUtc,
    refreshTokenExpiresAtUtc: data.refreshTokenExpiresAtUtc,
  });

  return data.accessToken as string;
}

export async function authorizedFetch(path: string, init?: RequestInit) {
  let access = await getAccessToken();
  if (!access) access = await refreshAccessToken();
  if (!access) return null;

  let response = await callUpstream(path, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      authorization: `Bearer ${access}`,
    },
  });

  if (response.status === 401) {
    access = await refreshAccessToken();
    if (!access) return response;
    response = await callUpstream(path, {
      ...init,
      headers: {
        ...(init?.headers || {}),
        authorization: `Bearer ${access}`,
      },
    });
  }

  return response;
}
