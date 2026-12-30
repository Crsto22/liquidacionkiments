import { NextRequest, NextResponse } from "next/server";
import { requireKimentsAdmin } from "@/lib/auth/server-admin";
import { getBackendUrl, safeParseJson } from "../../auth/_helpers";

type SucursalBackend = {
  idSucursal?: number;
  nombre?: string | null;
  tipo?: string | null;
  estado?: string | null;
};

type PaginaSucursales = {
  content?: SucursalBackend[];
  totalPages?: number;
};

const MAX_PAGINAS = 50;

export async function GET(request: NextRequest) {
  const auth = await requireKimentsAdmin(request);
  if (!auth.ok) return auth.response;

  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return NextResponse.json(
      { message: "BACKEND_URL no configurado" },
      { status: 500 },
    );
  }

  try {
    const pedirPagina = async (page: number): Promise<PaginaSucursales> => {
      let backendRes: Response;

      try {
        backendRes = await fetch(
          `${backendUrl}/api/sucursal/listar?page=${page}`,
          {
            method: "GET",
            cache: "no-store",
            headers: {
              Authorization: auth.authHeader,
              Accept: "application/json",
            },
          },
        );
      } catch {
        throw Object.assign(new Error("No se pudo conectar al servidor."), {
          status: 503,
        });
      }

      if (!backendRes.ok) {
        const { message } = await safeParseJson(
          backendRes,
          "No se pudieron cargar las sucursales.",
        );
        throw Object.assign(new Error(message), {
          status:
            backendRes.status === 401 || backendRes.status === 403
              ? backendRes.status
              : 502,
        });
      }

      return (await backendRes.json()) as PaginaSucursales;
    };

    const primera = await pedirPagina(0);
    const paginas: PaginaSucursales[] = [primera];
    const totalPaginas = Math.min(
      Math.max(primera.totalPages ?? 1, 1),
      MAX_PAGINAS,
    );

    for (let page = 1; page < totalPaginas; page += 1) {
      paginas.push(await pedirPagina(page));
    }

    const porId = new Map<
      number,
      { idSucursal: number; nombre: string; tipo: string }
    >();

    for (const pagina of paginas) {
      for (const item of pagina.content ?? []) {
        if (typeof item.idSucursal !== "number") continue;
        if (item.estado?.trim().toUpperCase() === "INACTIVO") continue;
        if (porId.has(item.idSucursal)) continue;

        porId.set(item.idSucursal, {
          idSucursal: item.idSucursal,
          nombre: item.nombre?.trim() || `Sucursal #${item.idSucursal}`,
          tipo: item.tipo?.trim().toUpperCase() ?? "",
        });
      }
    }

    return NextResponse.json(
      { sucursales: [...porId.values()] },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const status =
      typeof (error as { status?: number }).status === "number"
        ? (error as { status: number }).status
        : 502;
    const message =
      error instanceof Error
        ? error.message
        : "No se pudieron cargar las sucursales.";

    console.error("[KIMENTS_SUCURSALES]", error);
    return NextResponse.json({ message }, { status });
  }
}
