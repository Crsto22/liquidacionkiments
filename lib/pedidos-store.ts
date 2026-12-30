import { authFetch } from "@/lib/auth/auth-fetch";

export class ErrorApiPedidos extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function consultarLiquidaciones<T>(
  ruta: string,
  mensaje: string,
  init: RequestInit = {},
): Promise<T> {
  const respuesta = await authFetch(ruta, { cache: "no-store", ...init });
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !datos) {
    throw new ErrorApiPedidos(datos?.message ?? mensaje, respuesta.status);
  }
  return datos as T;
}
