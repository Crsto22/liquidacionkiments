import { NextRequest, NextResponse } from "next/server";
import {
  clearRefreshTokenCookie,
  clearSessionUserCookie,
  cookieParaBackend,
} from "../_helpers";

function clearSessionCookies(response: NextResponse, request: NextRequest) {
  clearRefreshTokenCookie(response, request);
  clearSessionUserCookie(response);
}

export async function POST(request: NextRequest) {
  try {
    const backendUrl = process.env.BACKEND_URL?.trim().replace(/\/+$/, "");
    const cookieHeader = cookieParaBackend(request);

    if (backendUrl && cookieHeader) {
      try {
        await fetch(`${backendUrl}/api/auth/logout`, {
          method: "POST",
          headers: { Cookie: cookieHeader },
        });
      } catch {
        // Limpiar localmente aunque el backend no responda.
      }
    }

    const response = NextResponse.json({ ok: true }, { status: 200 });
    clearSessionCookies(response, request);
    return response;
  } catch (error) {
    console.error("[LIQUIDACIONES_LOGOUT]", error);
    const response = NextResponse.json({ ok: true }, { status: 200 });
    clearSessionCookies(response, request);
    return response;
  }
}
