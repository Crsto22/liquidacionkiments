"use client";

import { useEffect, useState } from "react";
import {
  ChartBar,
  ChartLine,
  Crown,
  Eye,
  Receipt5,
  Sparkles,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import { FotoCliente } from "@/components/foto-cliente";
import { usePedidos } from "@/lib/pedidos-provider";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { cn } from "@/lib/utils";
import type { ResumenPedidosLive } from "@/lib/live/resumen-pedidos-types";
import { claveSalaLive, type MetricasPorLive } from "@/lib/live/use-metricas-live";

const dinero = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});
const porcentaje = new Intl.NumberFormat("es-PE", { style: "percent", maximumFractionDigits: 1 });
const entero = new Intl.NumberFormat("es-PE");

function horaCorta(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Lima",
  });
}

function construirLinea(puntos: [number, number][]) {
  if (puntos.length === 0) return "";
  if (puntos.length === 1) {
    return `M0 ${puntos[0][1]} L100 ${puntos[0][1]}`;
  }

  let d = `M${puntos[0][0].toFixed(2)} ${puntos[0][1].toFixed(2)}`;
  for (let i = 1; i < puntos.length; i += 1) {
    const [px, py] = puntos[i - 1];
    const [cx, cy] = puntos[i];
    const mx = (px + cx) / 2;
    d += ` C${mx.toFixed(2)} ${py.toFixed(2)}, ${mx.toFixed(2)} ${cy.toFixed(2)}, ${cx.toFixed(2)} ${cy.toFixed(2)}`;
  }
  return d;
}

function useResumenPedidos(ruta: string | null) {
  const { pedidos } = usePedidos();
  const [respuesta, setRespuesta] = useState<{ ruta: string; datos?: ResumenPedidosLive; error?: boolean }>();

  useEffect(() => {
    if (!ruta) return;
    const control = new AbortController();
    let leyendo = false;
    const cargar = async () => {
      if (leyendo) return;
      leyendo = true;
      try {
        const datos = await consultarLiquidaciones<ResumenPedidosLive>(ruta, "No se pudieron cargar los pedidos del live.",
          { signal: control.signal });
        if (!control.signal.aborted) setRespuesta({ ruta, datos });
      } catch {
        if (!control.signal.aborted) setRespuesta({ ruta, error: true });
      } finally {
        leyendo = false;
      }
    };
    void cargar();
    const reloj = window.setInterval(() => { void cargar(); }, 15000);
    return () => {
      window.clearInterval(reloj);
      control.abort();
    };
  }, [ruta, pedidos]);

  return respuesta?.ruta === ruta ? respuesta : undefined;
}

export default function LiveMetricsPanel({
  usuarioActivo,
  salaActiva,
  transmisionActiva,
  metricas,
  onAbrirRegistro,
  className,
}: {
  usuarioActivo?: string;
  salaActiva?: string;
  transmisionActiva: boolean;
  metricas: MetricasPorLive;
  onAbrirRegistro: () => void;
  className?: string;
}) {
  const claveActiva = usuarioActivo
    ?.trim()
    .replace(/^@+/, "")
    .toLowerCase();
  const ruta = claveActiva && salaActiva
    ? `/api/live/resumen-pedidos?${new URLSearchParams({ usuario: claveActiva, sala: salaActiva })}`
    : null;
  const resumen = useResumenPedidos(ruta);
  const ventas = resumen?.datos;
  const comprador = ventas?.comprador;
  const claveSala = claveSalaLive(claveActiva, salaActiva);
  const metricasActivas = claveSala ? metricas[claveSala] : undefined;
  const puntos = metricasActivas?.puntos ?? [];
  const pico = metricasActivas?.max ?? 0;
  const actual = transmisionActiva ? puntos.at(-1)?.v ?? 0 : 0;

  const valores =
    puntos.length === 0
      ? []
      : puntos.length === 1
        ? [puntos[0].v, puntos[0].v]
        : puntos.map((punto) => punto.v);

  const escala = Math.max(pico, ...valores, 1) * 1.15;
  const coords: [number, number][] = valores.map((valor, indice) => [
    valores.length <= 1 ? 0 : (indice / (valores.length - 1)) * 100,
    96 - (valor / escala) * 86,
  ]);
  const linea = construirLinea(coords);
  const area = coords.length > 0 ? `${linea} L100 100 L0 100 Z` : "";

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-3">
        <ChartBar
          size={15}
          weight="Filled"
          className="shrink-0 text-muted-foreground"
        />
        <p className="text-sm font-semibold">Métricas del live</p>
        <Button
          type="button"
          size="sm"
          onClick={onAbrirRegistro}
          aria-label="Registrar pedido"
          className="ml-auto h-7 shrink-0 rounded-full px-2.5 text-[11px]"
        >
          <Receipt5 size={13} data-icon="inline-start" />
          <span className="xl:hidden">Registrar</span>
          <span className="hidden xl:inline">Registrar pedido</span>
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 [scrollbar-width:thin]">
        <section className="rounded-xl bg-[#f6f8f7] p-2.5 ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <ChartLine size={13} weight="Filled" />
                Espectadores en vivo
              </p>
              <p className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums">
                {actual.toLocaleString("es-PE")}
              </p>
            </div>
            {transmisionActiva && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                Ahora
              </span>
            )}
          </div>

          <div className="relative mt-1.5 h-20 w-full">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col justify-between py-1"
            >
              {[0, 1, 2].map((lineaGuia) => (
                <span
                  key={lineaGuia}
                  className="block border-t border-dashed border-border/50"
                />
              ))}
            </div>

            {puntos.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
                <ChartLine
                  size={16}
                  weight="Filled"
                  className="text-muted-foreground/60"
                />
                <p className="text-[11px] text-muted-foreground">
                  {transmisionActiva ? "Esperando espectadores del live…" : "Sin señal en vivo"}
                </p>
              </div>
            ) : (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full overflow-visible"
                >
                  <defs>
                    <linearGradient
                      id="liveViewersFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="rgb(59 130 246)"
                        stopOpacity="0.32"
                      />
                      <stop
                        offset="100%"
                        stopColor="rgb(59 130 246)"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>
                  <path d={area} fill="url(#liveViewersFill)" />
                  <path
                    d={linea}
                    fill="none"
                    stroke="rgb(59 130 246)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span
                  aria-hidden="true"
                  className="absolute right-0 size-2 -translate-y-1/2 translate-x-1/2 rounded-full bg-blue-500 ring-2 ring-background"
                  style={{ top: `${coords[coords.length - 1][1]}%` }}
                />
              </>
            )}
          </div>

          <div className="mt-0.5 flex justify-between text-[10px] text-muted-foreground tabular-nums">
            <span>{puntos.length > 0 ? horaCorta(puntos[0].t) : "—"}</span>
            <span>
              Pico {pico > 0 ? pico.toLocaleString("es-PE") : "—"}
            </span>
            <span>
              {puntos.length > 0
                ? transmisionActiva ? "Ahora" : horaCorta(puntos[puntos.length - 1].t)
                : "—"}
            </span>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <section className="min-w-0 rounded-xl bg-blue-950 p-3 text-white ring-0">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-white/70">
              <Eye size={13} weight="Filled" className="text-white/80" />
              Máximo de espectadores
            </p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">
              {pico > 0 ? pico.toLocaleString("es-PE") : "—"}
            </p>
            <p className="mt-0.5 truncate text-[10px] text-white/70">
              Pico de hoy · hora de Lima
            </p>
          </section>

          <section className="min-w-0 rounded-xl bg-zinc-700 p-3 text-white ring-0 dark:bg-zinc-700 dark:ring-1 dark:ring-white/10">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-white/70">
              <Crown size={13} weight="Filled" className="text-white/80" />
              Quién compró más
            </p>
            {comprador ? (
              <>
                <div className="mt-2 flex items-center gap-2">
                  <FotoCliente id={comprador.id} nombre={comprador.nombre} disponible={comprador.tieneFoto} size={32} />
                  <p className="min-w-0 truncate text-xs font-semibold">{comprador.nombre}</p>
                </div>
                <p className="mt-1.5 truncate text-[10px] text-white/70">
                  {entero.format(comprador.pedidos)} {comprador.pedidos === 1 ? "pedido" : "pedidos"} · {dinero.format(comprador.total)}
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs text-white/70">{ventas ? "Sin compras de clientes identificados" : "—"}</p>
            )}
          </section>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <section className="min-w-0 rounded-xl bg-[#f6f8f7] p-3 ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Receipt5 size={13} weight="Filled" />
              Pedidos
            </p>
            <div className="mt-1 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-lg font-semibold tracking-tight tabular-nums">
                  {ventas ? entero.format(ventas.registrados) : "—"}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {ventas ? `${entero.format(ventas.pagados)} pagados hoy` : "Registrados hoy"}
                </p>
              </div>
            </div>
          </section>

          <section className="min-w-0 rounded-xl bg-[#f6f8f7] p-3 ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Sparkles size={13} weight="Filled" />
              Conversión
            </p>
            <div className="mt-1 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-lg font-semibold tracking-tight tabular-nums">
                  {ventas?.conversion != null ? porcentaje.format(ventas.conversion) : "—"}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {ventas?.registrados ? `${entero.format(ventas.pagados)} de ${entero.format(ventas.registrados)} pagados` : "Pedidos pagados / registrados"}
                </p>
              </div>
            </div>
          </section>
        </div>
        {resumen?.error ? (
          <p role="status" className="text-xs text-muted-foreground">No se pudieron actualizar los pedidos del live.</p>
        ) : ruta && !resumen ? (
          <p role="status" className="text-xs text-muted-foreground">Cargando pedidos del live…</p>
        ) : !ruta ? (
          <p className="text-xs text-muted-foreground">Las métricas se muestran cuando se identifica la transmisión.</p>
        ) : null}
      </div>
    </div>
  );
}
