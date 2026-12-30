import { NextRequest, NextResponse } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import {
  ErrorLiveTikTok,
  agregarLiveTikTokUsuario,
  listarLiveTikTokUsuarios,
  normalizarUsuarioTikTok,
  usuarioTikTokValido,
} from "@/lib/live/tiktok-usuarios";

const SIN_CACHE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  try {
    const usuarios = await listarLiveTikTokUsuarios();
    return NextResponse.json({ usuarios }, { headers: SIN_CACHE });
  } catch (error) {
    console.error("[LIVE_TIKTOK_USUARIOS_GET]", error);
    return NextResponse.json(
      { message: "No se pudieron cargar los usuarios de TikTok." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    usuario?: unknown;
  } | null;

  const usuario = normalizarUsuarioTikTok(
    typeof body?.usuario === "string" ? body.usuario : "",
  );

  if (!usuarioTikTokValido(usuario)) {
    return NextResponse.json(
      {
        message:
          "Ingresa un usuario de TikTok válido (2 a 24 caracteres: letras, números, puntos o guion bajo).",
      },
      { status: 400 },
    );
  }

  try {
    const creado = await agregarLiveTikTokUsuario(usuario);
    return NextResponse.json(
      { usuario: creado },
      { status: 201, headers: SIN_CACHE },
    );
  } catch (error) {
    if (error instanceof ErrorLiveTikTok) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }

    console.error("[LIVE_TIKTOK_USUARIOS_POST]", error);
    return NextResponse.json(
      { message: "No se pudo guardar el usuario de TikTok." },
      { status: 500 },
    );
  }
}
