import type { RegistroPagoPedido } from "@/lib/pedidos-types";

export class ErrorPedido extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export function texto(valor: unknown, maximo: number, campo: string) {
  if (valor == null) return "";
  if (typeof valor !== "string" || valor.trim().length > maximo) {
    throw new ErrorPedido(`${campo}: ingresa un texto de hasta ${maximo} caracteres.`);
  }
  return valor.trim();
}

const fechaISO = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" });

export function esId(valor: unknown): valor is string {
  return typeof valor === "string" && /^[1-9]\d{0,19}$/.test(valor) &&
    BigInt(valor) <= BigInt("18446744073709551615");
}

export function interpretarPago(body: Record<string, unknown> | null): RegistroPagoPedido {
  const metodo = texto(body?.metodo, 80, "Método de pago");
  if (!metodo) {
    throw new ErrorPedido("Selecciona un método de pago.");
  }
  const cuentaId = body?.cuentaId;
  if (!esId(cuentaId)) throw new ErrorPedido("Selecciona una cuenta de cobro activa.");
  const codigoOperacion = texto(body?.codigoOperacion, 100, "Código de operación");
  if (codigoOperacion.length < 3) {
    throw new ErrorPedido("El código de operación debe tener al menos 3 caracteres.");
  }
  const fechaOperacion = texto(body?.fechaOperacion, 10, "Fecha de operación");
  const fecha = new Date(`${fechaOperacion}T00:00:00Z`);
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(fechaOperacion) ||
      !Number.isFinite(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== fechaOperacion ||
      fechaOperacion > fechaISO.format(new Date())) {
    throw new ErrorPedido("Ingresa una fecha de operación válida que no sea futura.");
  }
  return { metodo, cuentaId, codigoOperacion, fechaOperacion };
}
