import { NextResponse, type NextRequest } from "next/server";
import { forwardCookies, normalizeBackendUser, setSessionUserCookie } from "../_helpers";
import { conectarPerfil, errorPerfil } from "./_backend";

export async function PUT(request: NextRequest) {
  const sesion = await conectarPerfil(request);
  if (!sesion.ok) return sesion.response;
  try {
    const datos = await request.json().catch(() => null);
    if (!datos || ![datos.nombre, datos.apellido, datos.correo, datos.telefono].every((valor) => typeof valor === "string")) {
      return NextResponse.json({ message: "Completa los datos del perfil." }, { status: 400 });
    }
    const respuesta = await sesion.enviar("perfil", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: datos.nombre.trim(), apellido: datos.apellido.trim(), correo: datos.correo.trim(),
        telefono: datos.telefono.trim(),
        passwordActual: typeof datos.passwordActual === "string" ? datos.passwordActual : undefined,
      }),
    });
    if (!respuesta.ok) return errorPerfil(respuesta, "No se pudieron guardar los datos.");
    const data = await respuesta.json();
    const user = normalizeBackendUser(data);
    const resultado = NextResponse.json({ user, access_token: data.access_token });
    forwardCookies(respuesta, resultado, request);
    setSessionUserCookie(resultado, user);
    return resultado;
  } catch {
    return NextResponse.json({ message: "No se pudo guardar el perfil en Kiments." }, { status: 503 });
  }
}
