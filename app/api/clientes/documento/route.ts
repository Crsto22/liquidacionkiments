import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { getBackendUrl, safeParseJson } from "../../auth/_helpers";
import { responderDatos } from "../../pedidos/_respuesta";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  const tipo = request.nextUrl.searchParams.get("tipo");
  const numero = request.nextUrl.searchParams.get("numero") ?? "";
  if (!(tipo === "DNI" && /^\d{8}$/.test(numero)) && !(tipo === "RUC" && /^\d{11}$/.test(numero))) {
    return responderDatos({ message: "Ingresa un DNI o RUC válido." }, 400);
  }
  const backend = getBackendUrl();
  if (!backend) return responderDatos({ message: "El servicio de consulta no está configurado." }, 503);
  try {
    const respuesta = await fetch(`${backend}/api/documento/${tipo!.toLowerCase()}/${numero}`, {
      headers: { Authorization: auth.authHeader, Accept: "application/json" },
      cache: "no-store", signal: AbortSignal.timeout(10000),
    });
    if (!respuesta.ok) {
      const { message } = await safeParseJson(respuesta, "No se pudo consultar el documento.");
      return responderDatos({ message }, respuesta.status);
    }
    const ficha = await respuesta.json();
    const nombre = tipo === "RUC" ? ficha.razonSocial
      : [ficha.nombres, ficha.apellidoPaterno, ficha.apellidoMaterno].filter(Boolean).join(" ");
    if (typeof nombre !== "string" || !nombre.trim()) {
      return responderDatos({ message: "No se encontraron datos para este documento." }, 404);
    }
    return responderDatos({ nombre, direccion: typeof ficha.direccion === "string" ? ficha.direccion : "" });
  } catch {
    return responderDatos({ message: "El servicio de consulta no está disponible." }, 503);
  }
}
