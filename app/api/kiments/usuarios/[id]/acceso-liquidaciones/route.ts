import { NextRequest, NextResponse } from "next/server";
import { requireKimentsAdmin } from "@/lib/auth/server-admin";
import { getBackendUrl, safeParseJson } from "../../../../auth/_helpers";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireKimentsAdmin(request);
  if (!auth.ok) return auth.response;

  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return NextResponse.json(
      { message: "BACKEND_URL no configurado" },
      { status: 500 },
    );
  }

  const { id: idParam } = await params;

  if (!/^\d+$/.test(idParam)) {
    return NextResponse.json(
      { message: "Identificador de usuario inválido." },
      { status: 400 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    acceso?: unknown;
  } | null;

  if (typeof body?.acceso !== "boolean") {
    return NextResponse.json(
      { message: "Indica si el usuario tiene acceso a Liquidaciones." },
      { status: 400 },
    );
  }

  let backendRes: Response;

  try {
    backendRes = await fetch(
      `${backendUrl}/api/usuario/${idParam}/acceso-liquidaciones`,
      {
        method: "PUT",
        cache: "no-store",
        headers: {
          Authorization: auth.authHeader,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ acceso: body.acceso }),
      },
    );
  } catch {
    return NextResponse.json(
      { message: "No se pudo conectar al servidor." },
      { status: 503 },
    );
  }

  if (!backendRes.ok) {
    const { message } = await safeParseJson(
      backendRes,
      "No se pudo actualizar el acceso a Liquidaciones.",
    );
    const status =
      backendRes.status === 400 ||
      backendRes.status === 401 ||
      backendRes.status === 403 ||
      backendRes.status === 404
        ? backendRes.status
        : 502;
    return NextResponse.json({ message }, { status });
  }

  const usuario = await backendRes.json().catch(() => null);

  return NextResponse.json(
    { ok: true, usuario },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
