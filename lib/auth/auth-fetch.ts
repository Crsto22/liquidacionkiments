import { getAccessToken, setAccessToken } from "./token-store";

let refreshPromise: Promise<string | null> | null = null;

function dispatchSessionExpired() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:session-expired"));
  }
}

function dispatchAccessDenied() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:access-denied"));
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch("/api/auth/refresh", { method: "POST" });

      if (res.status === 403) {
        setAccessToken(null);
        dispatchAccessDenied();
        return null;
      }

      if (!res.ok) {
        if (res.status === 401) {
          setAccessToken(null);
          dispatchSessionExpired();
        }
        return null;
      }

      const data = await res.json();
      setAccessToken(data.access_token);
      return data.access_token as string;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function authFetch(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  let token = getAccessToken();
  const headers = new Headers(options.headers);

  if (!token) {
    token = await refreshAccessToken();
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response = await fetch(url, { ...options, headers });

  if (response.status === 401) {
    const newToken = await refreshAccessToken();

    if (newToken) {
      headers.set("Authorization", `Bearer ${newToken}`);
      response = await fetch(url, { ...options, headers });
    }
  }

  return response;
}
