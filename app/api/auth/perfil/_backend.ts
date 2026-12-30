import { NextResponse, type NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { getBackendUrl, safeParseJson } from "../_helpers";

export async function conectarPerfil(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth;
  const url = getBackendUrl();
  if (!url) return { ok: false as const, response: NextResponse.json({ message: "Backend de Kiments no disponible." }, { status: 503 }) };
  return {
    ok: true as const,
    enviar(ruta: string, opciones: RequestInit) {
      const headers = new Headers(opciones.headers);
      headers.set("Authorization", auth.authHeader);
      return fetch(`${url}/api/auth/${ruta}`, { ...opciones, headers, cache: "no-store" });
    },
  };
}

export async function errorPerfil(respuesta: Response, fallback: string, contrasena = false) {
  const { message } = respuesta.status < 500 ? await safeParseJson(respuesta, fallback) : { message: fallback };
  const estado = contrasena && respuesta.status === 401 && message === "La contrasena actual es incorrecta"
    ? 400 : respuesta.status;
  return NextResponse.json({ message }, { status: estado });
}
