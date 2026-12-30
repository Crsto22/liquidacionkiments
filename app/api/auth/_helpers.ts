import type { NextRequest, NextResponse } from "next/server";
import { LEGACY_REFRESH_COOKIE, REFRESH_COOKIE, SESSION_USER_COOKIE } from "@/lib/auth/cookie-names";
import type { AuthUser } from "@/lib/auth/types";

interface CookieOptions {
  path?: string;
  maxAge?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "lax" | "strict" | "none";
  domain?: string;
  expires?: Date;
}

function refreshCookieOptions(request: NextRequest): CookieOptions {
  const domain = process.env.COOKIE_DOMAIN?.trim();
  return {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || request.nextUrl.protocol === "https:",
    sameSite: "lax",
    ...(domain ? { domain } : {}),
  };
}

export function cookieParaBackend(request: NextRequest): string | null {
  const propia = request.cookies.get(REFRESH_COOKIE)?.value;
  if (propia) return `${LEGACY_REFRESH_COOKIE}=${encodeURIComponent(propia)}`;

  // Migrar sesiones anteriores solo si esta app ya había guardado al usuario.
  if (!request.cookies.has(SESSION_USER_COOKIE)) return null;
  const anterior = request.headers.get("cookie")?.split(";").map((parte) => parte.trim())
    .filter((parte) => parte.startsWith(`${LEGACY_REFRESH_COOKIE}=`)).at(-1);
  return anterior || null;
}

export function forwardCookies(
  backendRes: Response,
  nextRes: NextResponse,
  request: NextRequest,
): boolean {
  const setCookieHeaders = backendRes.headers.getSetCookie();
  let guardaRenovacion = false;

  for (const raw of setCookieHeaders) {
    const parsed = parseSetCookie(raw);

    if (!parsed) continue;

    if (parsed.name === LEGACY_REFRESH_COOKIE) {
      nextRes.cookies.set(REFRESH_COOKIE, parsed.value, {
        ...refreshCookieOptions(request),
        maxAge: parsed.options.maxAge,
        expires: parsed.options.expires,
      });
      guardaRenovacion = Boolean(parsed.value && parsed.options.maxAge !== 0);
      continue;
    }

    nextRes.cookies.set(parsed.name, parsed.value, parsed.options);
  }
  return guardaRenovacion;
}

export function setSessionUserCookie(
  nextRes: NextResponse,
  user: AuthUser,
): void {
  nextRes.cookies.set(SESSION_USER_COOKIE, JSON.stringify(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionUserCookie(nextRes: NextResponse): void {
  nextRes.cookies.set(SESSION_USER_COOKIE, "", { path: "/", maxAge: 0 });
}

export function clearRefreshTokenCookie(nextRes: NextResponse, request: NextRequest): void {
  nextRes.cookies.set(REFRESH_COOKIE, "", {
    ...refreshCookieOptions(request),
    maxAge: 0,
  });
}

export function normalizeBackendUser(data: Record<string, unknown>): AuthUser {
  return {
    idUsuario: Number(data.idUsuario),
    nombre: String(data.nombre ?? ""),
    apellido: String(data.apellido ?? ""),
    correo: String(data.correo ?? ""),
    rol: String(data.rol ?? ""),
    estado: typeof data.estado === "string" ? data.estado : "ACTIVO",
    dni: typeof data.dni === "string" ? data.dni : null,
    telefono: typeof data.telefono === "string" ? data.telefono : null,
    fotoPerfilUrl:
      typeof data.fotoPerfilUrl === "string" ? data.fotoPerfilUrl : null,
    fechaCreacion: typeof data.fechaCreacion === "string" ? data.fechaCreacion : null,
    idSucursal: typeof data.idSucursal === "number" ? data.idSucursal : null,
    nombreSucursal:
      typeof data.nombreSucursal === "string" ? data.nombreSucursal : null,
    accesoCrm: data.accesoCrm === true,
    accesoPos: data.accesoPos !== false,
    accesoLiquidaciones: data.accesoLiquidaciones === true,
  };
}

export function getBackendUrl(): string | null {
  const url = process.env.BACKEND_URL?.trim();
  return url ? url.replace(/\/+$/, "") : null;
}

function parseSetCookie(
  raw: string,
): { name: string; value: string; options: CookieOptions } | null {
  const parts = raw.split(";").map((part) => part.trim());
  const [nameValue, ...attrs] = parts;

  if (!nameValue) return null;

  const eqIdx = nameValue.indexOf("=");
  if (eqIdx === -1) return null;

  const options: CookieOptions = {};

  for (const attr of attrs) {
    const lower = attr.toLowerCase();

    if (lower === "httponly") {
      options.httpOnly = true;
    } else if (lower === "secure") {
      options.secure = true;
    } else if (lower.startsWith("path=")) {
      options.path = attr.substring(5);
    } else if (lower.startsWith("max-age=")) {
      const maxAge = Number.parseInt(attr.substring(8), 10);
      if (Number.isFinite(maxAge)) options.maxAge = maxAge;
    } else if (lower.startsWith("expires=")) {
      const expires = new Date(attr.substring(8));
      if (!Number.isNaN(expires.getTime())) options.expires = expires;
    } else if (lower.startsWith("samesite=")) {
      options.sameSite = attr
        .substring(9)
        .toLowerCase() as CookieOptions["sameSite"];
    } else if (lower.startsWith("domain=")) {
      options.domain = attr.substring(7);
    }
  }

  return {
    name: nameValue.substring(0, eqIdx),
    value: nameValue.substring(eqIdx + 1),
    options,
  };
}

export async function safeParseJson(
  res: Response,
  fallbackMessage: string,
): Promise<{ message: string }> {
  const text = await res.text();

  try {
    const json = JSON.parse(text);
    return { message: json.message || fallbackMessage };
  } catch {
    return { message: text || fallbackMessage };
  }
}
