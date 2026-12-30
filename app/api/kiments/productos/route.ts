import { NextRequest, NextResponse } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { listarProductosDisponiblesKiments } from "@/lib/kiments/productos";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  try {
    const productos = await listarProductosDisponiblesKiments();
    return NextResponse.json(
      { productos },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[KIMENTS_PRODUCTOS]", error);
    return NextResponse.json(
      { error: "No se pudo cargar el catálogo de Kiments" },
      { status: 500 },
    );
  }
}
