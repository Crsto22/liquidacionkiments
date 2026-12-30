import { ADMIN_ROLE } from "@/lib/auth/roles";

export const estadosProgramados = ["Programado", "En camino", "Entregado"] as const;
export type EstadoProgramado = (typeof estadosProgramados)[number];
export type EstadoEnvio = "Por programar" | EstadoProgramado;

export type EnvioProgramado = {
  pedidoId: string;
  fechaEnvio: string;
  nota?: string;
  programadoPor?: string;
  estado: EstadoProgramado;
};

export type Envio = EnvioProgramado | {
  pedidoId: string;
  fechaEnvio: null;
  nota?: undefined;
  programadoPor?: string;
  estado: "Por programar";
};

export type EventoEnvio = {
  id: string;
  accion: "Programado" | "Reprogramado" | "Programación retirada";
  fechaAnterior: string | null;
  fechaNueva: string | null;
  usuario: string;
  registradoEn: string;
};

export function puedeReprogramarEnvios(rol: string | null | undefined) {
  return rol?.trim().toUpperCase() === ADMIN_ROLE;
}

export const maximoLoteEnvios = 100;

const fechaLima = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" });

export function hoyEnvios() {
  return fechaLima.format(new Date());
}

export function esFechaEnvio(valor: unknown): valor is string {
  if (typeof valor !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(valor + "T00:00:00Z");
  return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

export function esEstadoProgramado(valor: unknown): valor is EstadoProgramado {
  return estadosProgramados.some((estado) => estado === valor);
}
