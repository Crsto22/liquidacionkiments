import { NextRequest, NextResponse } from "next/server";
import { requireKimentsAdmin } from "@/lib/auth/server-admin";
import { getBackendUrl, safeParseJson } from "../../../auth/_helpers";

type ActualizarUsuarioBody = {
  nombre?: unknown;
  apellido?: unknown;
  dni?: unknown;
  telefono?: unknown;
  email?: unknown;
  rol?: unknown;
  estado?: unknown;
  idSucursal?: unknown;
  idsSucursales?: unknown;
  idTurno?: unknown;
  puedeAceptarPedidos?: unknown;
  accesoCrm?: unknown;
  accesoPos?: unknown;
  accesoLiquidaciones?: unknown;
};

const ROLES_PERMITIDOS = new Set([
  "ADMINISTRADOR",
  "VENTAS",
  "ALMACEN",
  "VENTAS_ALMACEN",
]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseId(idParam: string): number | null {
  if (!/^\d+$/.test(idParam)) return null;
  const id = Number(idParam);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function statusDesdeBackend(status: number): number {
  return status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 409
    ? status
    : 502;
}

export async function PUT(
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
  const id = parseId(idParam);

  if (id === null) {
    return NextResponse.json(
      { message: "Identificador de usuario inválido." },
      { status: 400 },
    );
  }

  const body = (await request.json().catch(() => null)) as
    | ActualizarUsuarioBody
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
  const rol =
    typeof body?.rol === "string" ? body.rol.trim().toUpperCase() : "";
  const estado =
    typeof body?.estado === "string" ? body.estado.trim().toUpperCase() : "";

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
  if (!ROLES_PERMITIDOS.has(rol)) {
    return NextResponse.json(
      { message: "Selecciona un rol válido." },
      { status: 400 },
    );
  }
  if (estado !== "ACTIVO" && estado !== "INACTIVO") {
    return NextResponse.json(
      { message: "Selecciona un estado válido." },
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

  const idsSucursales = Array.isArray(body?.idsSucursales)
    ? body.idsSucursales
        .map((item) => Number(item))
        .filter(
          (item) =>
            Number.isInteger(item) && item > 0 && item !== idSucursal,
        )
    : [];
  const idTurnoNumero = Number(body?.idTurno);
  const idTurno =
    Number.isInteger(idTurnoNumero) && idTurnoNumero > 0
      ? idTurnoNumero
      : null;

  const payload = {
    nombre,
    apellido,
    dni,
    telefono,
    correo: email,
    rol,
    estado,
    idSucursal: esAdmin ? null : idSucursal,
    idsSucursales: esAdmin ? [] : idsSucursales,
    idTurno,
    puedeAceptarPedidos:
      !esAdmin && body?.puedeAceptarPedidos === true,
    accesoCrm: !esAdmin && body?.accesoCrm === true,
    accesoPos: esAdmin ? true : body?.accesoPos === true,
    accesoLiquidaciones:
      !esAdmin && body?.accesoLiquidaciones === true,
  };

  let backendRes: Response;

  try {
    backendRes = await fetch(`${backendUrl}/api/usuario/actualizar/${id}`, {
      method: "PUT",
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
      "No se pudo actualizar el usuario.",
    );
    return NextResponse.json(
      { message },
      { status: statusDesdeBackend(backendRes.status) },
    );
  }

  const usuario = await backendRes.json().catch(() => null);

  return NextResponse.json(
    { message: "Usuario actualizado correctamente.", usuario },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(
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
  const id = parseId(idParam);

  if (id === null) {
    return NextResponse.json(
      { message: "Identificador de usuario inválido." },
      { status: 400 },
    );
  }

  let backendRes: Response;

  try {
    backendRes = await fetch(`${backendUrl}/api/usuario/eliminar/${id}`, {
      method: "DELETE",
      cache: "no-store",
      headers: {
        Authorization: auth.authHeader,
        Accept: "application/json",
      },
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
      "No se pudo eliminar el usuario.",
    );
    return NextResponse.json(
      { message },
      { status: statusDesdeBackend(backendRes.status) },
    );
  }

  return NextResponse.json(
    { message: "Usuario eliminado correctamente." },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
