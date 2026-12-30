import { NextRequest, NextResponse } from "next/server";
import { requireKimentsAdmin } from "@/lib/auth/server-admin";
import { getBackendUrl, safeParseJson } from "../../auth/_helpers";

type UsuarioBackend = {
  idUsuario?: number;
  nombre?: string;
  apellido?: string;
  dni?: string | null;
  telefono?: string | null;
  correo?: string;
  fotoPerfilUrl?: string | null;
  rol?: string;
  estado?: string;
  fechaCreacion?: string | null;
  idSucursal?: number | null;
  nombreSucursal?: string | null;
  sucursalesPermitidas?: { idSucursal?: number | null }[] | null;
  idTurno?: number | null;
  puedeAceptarPedidos?: boolean | null;
  accesoCrm?: boolean | null;
  accesoPos?: boolean | null;
  accesoLiquidaciones?: boolean | null;
};

type PaginaUsuarios = {
  content?: UsuarioBackend[];
  totalPages?: number;
  last?: boolean;
};

type UsuarioKiments = {
  idUsuario: number;
  nombre: string;
  apellido: string;
  dni: string | null;
  telefono: string | null;
  correo: string;
  fotoPerfilUrl: string | null;
  rol: string;
  estado: string;
  fechaCreacion: string | null;
  idSucursal: number | null;
  nombreSucursal: string | null;
  idsSucursales: number[];
  idTurno: number | null;
  puedeAceptarPedidos: boolean;
  accesoCrm: boolean;
  accesoPos: boolean;
  accesoLiquidaciones: boolean;
};

type ErrorConEstado = Error & { status?: number };

type CrearUsuarioBody = {
  nombre?: unknown;
  apellido?: unknown;
  dni?: unknown;
  telefono?: unknown;
  email?: unknown;
  password?: unknown;
  rol?: unknown;
  idSucursal?: unknown;
  accesoCrm?: unknown;
  accesoPos?: unknown;
};

const MAX_PAGINAS = 100;
const ROLES_PERMITIDOS = new Set([
  "ADMINISTRADOR",
  "VENTAS",
  "ALMACEN",
  "VENTAS_ALMACEN",
]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizar(item: UsuarioBackend): UsuarioKiments | null {
  if (typeof item.idUsuario !== "number" || !item.correo?.trim()) {
    return null;
  }

  const rol = item.rol?.trim().toUpperCase() ?? "";
  const esAdmin = rol === "ADMINISTRADOR" || rol === "SISTEMA";
  const idSucursal =
    typeof item.idSucursal === "number" ? item.idSucursal : null;
  const idsSucursales = (item.sucursalesPermitidas ?? [])
    .map((sucursal) => sucursal?.idSucursal)
    .filter(
      (id): id is number =>
        typeof id === "number" && id !== idSucursal,
    );

  return {
    idUsuario: item.idUsuario,
    nombre: item.nombre?.trim() ?? "",
    apellido: item.apellido?.trim() ?? "",
    dni: item.dni?.trim() || null,
    telefono: item.telefono?.trim() || null,
    correo: item.correo.trim(),
    fotoPerfilUrl: item.fotoPerfilUrl?.trim() || null,
    rol,
    estado: item.estado?.trim().toUpperCase() ?? "ACTIVO",
    fechaCreacion: item.fechaCreacion ?? null,
    idSucursal,
    nombreSucursal: item.nombreSucursal?.trim() || null,
    idsSucursales: [...new Set(idsSucursales)],
    idTurno: typeof item.idTurno === "number" ? item.idTurno : null,
    puedeAceptarPedidos: !esAdmin && item.puedeAceptarPedidos === true,
    accesoCrm: item.accesoCrm === true,
    accesoPos: esAdmin || item.accesoPos !== false,
    accesoLiquidaciones:
      esAdmin || item.accesoLiquidaciones === true,
  };
}

function errorConEstado(message: string, status: number): ErrorConEstado {
  return Object.assign(new Error(message), { status });
}

export async function GET(request: NextRequest) {
  const auth = await requireKimentsAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const backendUrl = getBackendUrl();

    if (!backendUrl) {
      return NextResponse.json(
        { message: "BACKEND_URL no configurado" },
        { status: 500 },
      );
    }

    const pedirPagina = async (page: number): Promise<PaginaUsuarios> => {
      let backendRes: Response;

      try {
        backendRes = await fetch(
          `${backendUrl}/api/usuario/listar?page=${page}`,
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
        throw errorConEstado("No se pudo conectar al servidor.", 503);
      }

      if (!backendRes.ok) {
        const { message } = await safeParseJson(
          backendRes,
          "Error al listar usuarios de Kiments",
        );
        const status =
          backendRes.status === 401 || backendRes.status === 403
            ? backendRes.status
            : 502;
        throw errorConEstado(message, status);
      }

      return (await backendRes.json()) as PaginaUsuarios;
    };

    const primera = await pedirPagina(0);
    const paginas: PaginaUsuarios[] = [primera];
    const totalPaginas = Math.min(
      Math.max(primera.totalPages ?? 1, 1),
      MAX_PAGINAS,
    );

    for (let page = 1; page < totalPaginas; page += 1) {
      paginas.push(await pedirPagina(page));
    }

    const porId = new Map<number, UsuarioKiments>();

    for (const pagina of paginas) {
      for (const item of pagina.content ?? []) {
        const usuario = normalizar(item);
        if (usuario && !porId.has(usuario.idUsuario)) {
          porId.set(usuario.idUsuario, usuario);
        }
      }
    }

    return NextResponse.json(
      { usuarios: [...porId.values()] },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const status =
      typeof (error as ErrorConEstado).status === "number"
        ? (error as ErrorConEstado).status!
        : 502;
    const message =
      error instanceof Error
        ? error.message
        : "Error al listar usuarios de Kiments";

    console.error("[KIMENTS_USUARIOS]", error);

    return NextResponse.json({ message }, { status });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireKimentsAdmin(request);
  if (!auth.ok) return auth.response;

  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return NextResponse.json(
      { message: "BACKEND_URL no configurado" },
      { status: 500 },
    );
  }

  const body = (await request.json().catch(() => null)) as
    | CrearUsuarioBody
    | null;

  const nombre =
    typeof body?.nombre === "string" ? body.nombre.trim() : "";
  const apellido =
    typeof body?.apellido === "string" ? body.apellido.trim() : "";
  const dni = typeof body?.dni === "string" ? body.dni.trim() : "";
  const telefono =
    typeof body?.telefono === "string" ? body.telefono.trim() : "";
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const rol =
    typeof body?.rol === "string" ? body.rol.trim().toUpperCase() : "";

  if (nombre.length < 2 || apellido.length < 2) {
    return NextResponse.json(
      { message: "Ingresa nombre y apellido válidos." },
      { status: 400 },
    );
  }
  if (!/^\d{8}$/.test(dni)) {
    return NextResponse.json(
      { message: "El DNI debe tener exactamente 8 dígitos." },
      { status: 400 },
    );
  }
  if (!/^\d{9}$/.test(telefono)) {
    return NextResponse.json(
      { message: "El teléfono debe tener exactamente 9 dígitos." },
      { status: 400 },
    );
  }
  if (!EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { message: "Ingresa un correo válido." },
      { status: 400 },
    );
  }
  if (password.length < 8) {
    return NextResponse.json(
      { message: "La contraseña debe tener al menos 8 caracteres." },
      { status: 400 },
    );
  }
  if (!ROLES_PERMITIDOS.has(rol)) {
    return NextResponse.json(
      { message: "Selecciona un rol válido." },
      { status: 400 },
    );
  }

  const esAdmin = rol === "ADMINISTRADOR";
  const idSucursalNumero = Number(body?.idSucursal);
  const idSucursal =
    !esAdmin && Number.isInteger(idSucursalNumero) && idSucursalNumero > 0
      ? idSucursalNumero
      : null;

  if (!esAdmin && idSucursal === null) {
    return NextResponse.json(
      { message: "Selecciona una sucursal para el usuario." },
      { status: 400 },
    );
  }

  const payload = {
    nombre,
    apellido,
    dni,
    telefono,
    email,
    password,
    rol,
    idSucursal,
    idsSucursales: [],
    idTurno: null,
    puedeAceptarPedidos: false,
    accesoCrm: !esAdmin && body?.accesoCrm === true,
    accesoPos: esAdmin ? true : body?.accesoPos === true,
    accesoLiquidaciones: !esAdmin,
  };

  let backendRes: Response;

  try {
    backendRes = await fetch(`${backendUrl}/api/auth/registro`, {
      method: "POST",
      cache: "no-store",
      headers: {
        Authorization: auth.authHeader,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return NextResponse.json(
      { message: "No se pudo conectar al servidor." },
      { status: 503 },
    );
  }

  if (!backendRes.ok) {
    const { message } = await safeParseJson(
      backendRes,
      "No se pudo crear el usuario.",
    );
    const status =
      backendRes.status === 400 ||
      backendRes.status === 401 ||
      backendRes.status === 403 ||
      backendRes.status === 409
        ? backendRes.status
        : 502;
    return NextResponse.json({ message }, { status });
  }

  return NextResponse.json(
    { message: "Usuario creado correctamente." },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
