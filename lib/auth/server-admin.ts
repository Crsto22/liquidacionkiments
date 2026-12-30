import { NextResponse, type NextRequest } from "next/server";
import { esRolAdministrador, hasLiquidacionesAccess } from "@/lib/auth/roles";
import type { AuthUser } from "@/lib/auth/types";

type ResultadoSesion =
  | { ok: true; user: AuthUser; authHeader: string }
  | { ok: false; response: NextResponse };

async function validarSesion(request: NextRequest): Promise<ResultadoSesion> {
  const authHeader = request.headers.get("authorization");
  const backendUrl = process.env.BACKEND_URL?.trim().replace(/\/+$/, "");

  if (!backendUrl) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "BACKEND_URL no configurado" },
        { status: 500 },
      ),
    };
  }

  if (!authHeader) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "No autenticado" },
        { status: 401 },
      ),
    };
  }

  let backendRes: Response;

  try {
    backendRes = await fetch(`${backendUrl}/api/auth/me`, {
      method: "GET",
      cache: "no-store",
      headers: {
        Authorization: authHeader,
        Accept: "application/json",
      },
    });
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "No se pudo conectar al servidor." },
        { status: 503 },
      ),
    };
  }

  if (!backendRes.ok) {
    const status =
      backendRes.status === 401 || backendRes.status === 403
        ? backendRes.status
        : 502;
    const message =
      backendRes.status === 401
        ? "No autenticado"
        : backendRes.status === 403
          ? "No tienes permisos para esta acción."
          : "No se pudo validar la sesión.";

    return {
      ok: false,
      response: NextResponse.json({ message }, { status }),
    };
  }

  const data = (await backendRes.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  const user: AuthUser = {
    idUsuario: Number(data?.idUsuario),
    nombre: String(data?.nombre ?? ""),
    apellido: String(data?.apellido ?? ""),
    correo: String(data?.correo ?? ""),
    rol: String(data?.rol ?? ""),
    estado: typeof data?.estado === "string" ? data.estado : "ACTIVO",
    accesoPos: data?.accesoPos !== false,
    accesoLiquidaciones: data?.accesoLiquidaciones === true,
  };

  return { ok: true, user, authHeader };
}

/** Acceso general a Liquidaciones: administradores de Kiments o usuarios con acceso_liquidaciones. */
export async function requireLiquidacionesAccess(
  request: NextRequest,
): Promise<ResultadoSesion> {
  const sesion = await validarSesion(request);
  if (!sesion.ok) return sesion;

  if (!hasLiquidacionesAccess(sesion.user)) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "No tienes acceso a Liquidaciones" },
        { status: 403 },
      ),
    };
  }

  return sesion;
}

/** Módulos administrativos de Liquidaciones. */
export async function requireKimentsAdmin(
  request: NextRequest,
): Promise<ResultadoSesion> {
  const sesion = await requireLiquidacionesAccess(request);
  if (!sesion.ok) return sesion;

  if (!esRolAdministrador(sesion.user.rol)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          message:
            "Solo el administrador puede acceder a este módulo.",
        },
        { status: 403 },
      ),
    };
  }

  return sesion;
}
