import { NextResponse, type NextRequest } from "next/server";
import { clearRefreshTokenCookie, clearSessionUserCookie } from "../../_helpers";
import { conectarPerfil, errorPerfil } from "../_backend";

export async function POST(request: NextRequest) {
  const sesion = await conectarPerfil(request);
  if (!sesion.ok) return sesion.response;
  try {
    const datos = await request.json().catch(() => null);
    const campos = [datos?.passwordActual, datos?.passwordNueva, datos?.confirmarPassword];
    if (campos.some((valor) => typeof valor !== "string" || !valor)) {
      return NextResponse.json({ message: "Completa los campos de contraseña." }, { status: 400 });
    }
    const respuesta = await sesion.enviar("cambiar-password", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        passwordActual: datos.passwordActual, passwordNueva: datos.passwordNueva, confirmarPassword: datos.confirmarPassword,
      }),
    });
    if (!respuesta.ok) return errorPerfil(respuesta, "No se pudo cambiar la contraseña.", true);
    const resultado = NextResponse.json({ message: "Contraseña actualizada. Inicia sesión nuevamente." });
    clearSessionUserCookie(resultado);
    clearRefreshTokenCookie(resultado, request);
    return resultado;
  } catch {
    return NextResponse.json({ message: "No se pudo cambiar la contraseña en Kiments." }, { status: 503 });
  }
}
