import { NextRequest, NextResponse } from "next/server";
import { hasLiquidacionesAccess } from "@/lib/auth/roles";
import type { BackendLoginResponse } from "@/lib/auth/types";
import {
  forwardCookies,
  getBackendUrl,
  normalizeBackendUser,
  safeParseJson,
  setSessionUserCookie,
} from "../_helpers";

export async function POST(request: NextRequest) {
  try {
    let payload: { email?: string; password?: string };

    try {
      payload = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Datos de inicio de sesión inválidos" },
        { status: 400 },
      );
    }

    const email = typeof payload.email === "string" ? payload.email : "";
    const password =
      typeof payload.password === "string" ? payload.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { message: "Correo y contraseña son requeridos" },
        { status: 400 },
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
      backendRes = await fetch(`${backendUrl}/api/auth/autenticarse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
    } catch {
      return NextResponse.json(
        {
          message:
            "No se pudo conectar al servidor. Verifique que el backend esté activo.",
        },
        { status: 503 },
      );
    }

    if (!backendRes.ok) {
      const { message } = await safeParseJson(
        backendRes,
        "Error al autenticar",
      );
      return NextResponse.json({ message }, { status: backendRes.status });
    }

    const data = (await backendRes.json()) as BackendLoginResponse;
    const user = normalizeBackendUser(
      data as unknown as Record<string, unknown>,
    );

    if (!hasLiquidacionesAccess(user)) {
      return NextResponse.json(
        { message: "No tienes acceso a Liquidaciones" },
        { status: 403 },
      );
    }

    const response = NextResponse.json(
      { access_token: data.access_token, user },
      { status: 200 },
    );

    if (!forwardCookies(backendRes, response, request)) {
      return NextResponse.json({ message: "Kiments no devolvió una cookie para conservar la sesión." }, { status: 502 });
    }
    setSessionUserCookie(response, user);
    return response;
  } catch (error) {
    console.error("[LIQUIDACIONES_LOGIN]", error);
    return NextResponse.json(
      { message: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
