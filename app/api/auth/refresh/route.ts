import { NextRequest, NextResponse } from "next/server";
import { hasLiquidacionesAccess } from "@/lib/auth/roles";
import {
  clearSessionUserCookie,
  clearRefreshTokenCookie,
  cookieParaBackend,
  forwardCookies,
  getBackendUrl,
  normalizeBackendUser,
  safeParseJson,
  setSessionUserCookie,
} from "../_helpers";

export async function POST(request: NextRequest) {
  try {
    const cookieHeader = cookieParaBackend(request);

    if (!cookieHeader) {
      return NextResponse.json(
        { message: "No hay sesión activa" },
        { status: 401 },
      );
    }

    const backendUrl = getBackendUrl();

    if (!backendUrl) {
      return NextResponse.json(
        { message: "BACKEND_URL no configurado" },
        { status: 500 },
      );
    }

    let backendRes: Response;

    try {
      backendRes = await fetch(`${backendUrl}/api/auth/refresh`, {
        method: "POST",
        headers: { Cookie: cookieHeader },
      });
    } catch {
      return NextResponse.json(
        { message: "No se pudo conectar al servidor." },
        { status: 503 },
      );
    }

    if (!backendRes.ok) {
      const { message } = await safeParseJson(
        backendRes,
        "Sesión expirada",
      );
      const expirada = backendRes.status === 401 || backendRes.status === 403;
      const response = NextResponse.json({ message }, { status: backendRes.status });
      if (expirada) {
        clearRefreshTokenCookie(response, request);
        clearSessionUserCookie(response);
      }
      return response;
    }

    const data = await backendRes.json();

    let meRes: Response;

    try {
      meRes = await fetch(`${backendUrl}/api/auth/me`, {
        method: "GET",
        cache: "no-store",
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
    } catch {
      const response = NextResponse.json(
        { message: "No se pudo conectar al servidor." },
        { status: 503 },
      );
      forwardCookies(backendRes, response, request);
      return response;
    }

    if (!meRes.ok) {
      const { message } = await safeParseJson(
        meRes,
        "Error al obtener usuario autenticado",
      );
      const response = NextResponse.json(
        { message },
        { status: meRes.status >= 400 ? meRes.status : 400 },
      );
      forwardCookies(backendRes, response, request);
      clearSessionUserCookie(response);
      return response;
    }

    const user = normalizeBackendUser(await meRes.json());

    if (!hasLiquidacionesAccess(user)) {
      const response = NextResponse.json(
        { message: "No tienes acceso a Liquidaciones" },
        { status: 403 },
      );
      clearSessionUserCookie(response);
      return response;
    }

    const response = NextResponse.json(
      { access_token: data.access_token, user },
      { status: 200 },
    );
    forwardCookies(backendRes, response, request);
    setSessionUserCookie(response, user);
    return response;
  } catch (error) {
    console.error("[LIQUIDACIONES_REFRESH]", error);
    return NextResponse.json(
      { message: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
