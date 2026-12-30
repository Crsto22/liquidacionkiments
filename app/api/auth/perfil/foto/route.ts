import { NextResponse, type NextRequest } from "next/server";
import { normalizeBackendUser, setSessionUserCookie } from "../../_helpers";
import { conectarPerfil, errorPerfil } from "../_backend";

export async function GET(request: NextRequest) {
  const sesion = await conectarPerfil(request);
  if (!sesion.ok) return sesion.response;
  try {
    const respuesta = await sesion.enviar("foto-perfil", { method: "GET" });
    if (!respuesta.ok) return errorPerfil(respuesta, "No se pudo cargar la foto de perfil.");
    return new NextResponse(respuesta.body, {
      headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ message: "No se pudo cargar la foto de perfil." }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  const sesion = await conectarPerfil(request);
  if (!sesion.ok) return sesion.response;
  try {
    const archivo = (await request.formData()).get("file");
    if (!(archivo instanceof File) || archivo.size === 0 || archivo.size > 3 * 1024 * 1024) {
      return NextResponse.json({ message: "Selecciona una imagen de hasta 3 MB." }, { status: 400 });
    }
    const datos = new FormData();
    datos.set("file", archivo, archivo.name);
    const respuesta = await sesion.enviar("foto-perfil", { method: "PUT", body: datos });
    if (!respuesta.ok) return errorPerfil(respuesta, "No se pudo actualizar la foto.");
    const user = normalizeBackendUser(await respuesta.json());
    const resultado = NextResponse.json({ user });
    setSessionUserCookie(resultado, user);
    return resultado;
  } catch {
    return NextResponse.json({ message: "No se pudo actualizar la foto en Kiments." }, { status: 503 });
  }
}
