import { NextRequest, NextResponse } from "next/server";
import { hasLiquidacionesAccess } from "@/lib/auth/roles";
import {
  getBackendUrl,
  normalizeBackendUser,
  safeParseJson,
  setSessionUserCookie,
} from "../_helpers";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  try {
    const backendUrl = getBackendUrl();

    if (!backendUrl) {
      return NextResponse.json(
        { message: "BACKEND_URL no configurado" },
        { status: 500 },
      );
    }

    if (!authHeader) {
      return NextResponse.json(
        { message: "No autenticado" },
        { status: 401 },
      );
    }

    let backendRes: Response;

    try {
      backendRes = await fetch(`${backendUrl}/api/auth/me`, {
        method: "GET",
        cache: "no-store",
        headers: { Authorization: authHeader },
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
        "Error al obtener usuario autenticado",
      );
      return NextResponse.json(
        { message },
        { status: backendRes.status >= 400 ? backendRes.status : 400 },
      );
    }

    const user = normalizeBackendUser(await backendRes.json());

    if (!hasLiquidacionesAccess(user)) {
      return NextResponse.json(
        { message: "No tienes acceso a Liquidaciones" },
        { status: 403 },
      );
    }

    const response = NextResponse.json(user, { status: 200 });
    setSessionUserCookie(response, user);
    return response;
  } catch (error) {
    console.error("[LIQUIDACIONES_ME]", error);
    return NextResponse.json(
      { message: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
