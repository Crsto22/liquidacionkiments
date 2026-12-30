import { NextRequest, NextResponse } from "next/server";
import { isAdminRole } from "@/lib/auth/roles";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { listarAvisosSunat, marcarAvisoSunatLeido } from "@/lib/notificaciones-sunat";

export async function GET(request: NextRequest) {
  const acceso = await requireLiquidacionesAccess(request);
  if (!acceso.ok) return acceso.response;
  const { idUsuario, rol } = acceso.user;
  if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
    return NextResponse.json({ message: "No se pudo identificar al usuario." }, { status: 403 });
  }
  return NextResponse.json(await listarAvisosSunat(idUsuario, isAdminRole(rol)), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function PATCH(request: NextRequest) {
  const acceso = await requireLiquidacionesAccess(request);
  if (!acceso.ok) return acceso.response;
  const { idUsuario, rol } = acceso.user;
  if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
    return NextResponse.json({ message: "No se pudo identificar al usuario." }, { status: 403 });
  }
  const datos = await request.json().catch(() => null);
  const id = datos?.id;
  if (typeof id !== "string" || !/^[1-9]\d{0,19}$/.test(id) || BigInt(id) > BigInt("18446744073709551615")) {
    return NextResponse.json({ message: "El aviso no es válido." }, { status: 400 });
  }
  await marcarAvisoSunatLeido(id, idUsuario, isAdminRole(rol));
  return NextResponse.json({ ok: true });
}
