import { NextRequest, NextResponse } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import {
  eliminarLiveTikTokUsuario,
  parsearIdLiveTikTok,
} from "@/lib/live/tiktok-usuarios";

export async function DELETE(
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
    const eliminado = await eliminarLiveTikTokUsuario(id);

    if (!eliminado) {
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
    console.error("[LIVE_TIKTOK_USUARIOS_DELETE]", error);
    return NextResponse.json(
      { message: "No se pudo eliminar el usuario de TikTok." },
      { status: 500 },
    );
  }
}
