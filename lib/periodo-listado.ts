export const periodosListado = {
  hoy: "Hoy",
  ayer: "Ayer",
  "7dias": "Últimos 7 días",
  "15dias": "Últimos 15 días",
  mes: "Este mes",
} as const;

export type PeriodoPredefinido = keyof typeof periodosListado;
export type RangoListado = { desde: string; hasta: string };
export type PeriodoListado = PeriodoPredefinido | RangoListado;

const fechaLima = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" });

export function rangoPeriodoListado(periodo: PeriodoListado, ahora = new Date()): RangoListado {
  if (typeof periodo !== "string") return periodo;

  const hoy = fechaLima.format(ahora);
  if (periodo === "hoy") return { desde: hoy, hasta: hoy };
  if (periodo === "mes") return { desde: hoy.slice(0, 8) + "01", hasta: hoy };

  // Estas fechas representan días de calendario de Lima, sin horas.
  const fecha = new Date(hoy + "T00:00:00Z");
  const diasAnteriores = { ayer: 1, "7dias": 6, "15dias": 14 };
  fecha.setUTCDate(fecha.getUTCDate() - diasAnteriores[periodo]);
  const desde = fecha.toISOString().slice(0, 10);
  return { desde, hasta: periodo === "ayer" ? desde : hoy };
}
