import { NextRequest, NextResponse } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import {
  marcarUsoLiveTikTokUsuario,
  parsearIdLiveTikTok,
} from "@/lib/live/tiktok-usuarios";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  const { id: idParam } = await params;
  const id = parsearIdLiveTikTok(idParam);

  if (id === null) {
    return NextResponse.json(
      { message: "Identificador de live inválido." },
      { status: 400 },
    );
  }

  try {
    const actualizado = await marcarUsoLiveTikTokUsuario(id);

    if (!actualizado) {
      return NextResponse.json(
        { message: "Usuario de TikTok no encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[LIVE_TIKTOK_USUARIOS_USO]", error);
    return NextResponse.json(
      { message: "No se pudo actualizar el live." },
      { status: 500 },
    );
  }
}
