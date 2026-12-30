"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { IconComponent } from "reicon-react";
import {
  AlertTriangle,
  Bill,
  FileCheck,
  FilePdf,
  FileText,
  History,
  InfoCircle,
  Receipt5,
  ReceiptText,
  Refresh,
  ShoppingBag,
  Users,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { descargarComprobante } from "@/lib/facturacion-store";
import {
  etiquetaAmbienteFacturacion,
  numeroComprobante,
  type AmbienteFacturacion,
  type ArchivoComprobante,
  type ComprobanteBeta,
  type EventoComprobante,
} from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { cn } from "@/lib/utils";
import { BajaComprobantePanel } from "../baja-comprobante";

const panel =
  "overflow-hidden rounded-2xl bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";

const dinero = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});
const fechaHora = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});

const etiquetas: Record<string, string> = {
  PENDIENTE: "Pendiente de envío",
  PENDIENTE_ENVIO: "Pendiente de envío",
  ENVIANDO: "Enviando a SUNAT",
  POR_VERIFICAR: "Por verificar",
  ERROR_PREPARACION: "Error de preparación",
  ACEPTADO: "Aceptado",
  RECHAZADO: "Rechazado",
  OBSERVADO: "Aceptado con observaciones",
  DADO_DE_BAJA: "Dado de baja",
  REGISTRADO: "Comprobante registrado",
};
const intermedios = ["PENDIENTE", "PENDIENTE_ENVIO", "ENVIANDO", "POR_VERIFICAR"];

const tonos = {
  emerald: {
    pill: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  amber: {
    pill: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  rose: {
    pill: "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
    dot: "bg-rose-500",
  },
  sky: {
    pill: "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
    dot: "bg-sky-500",
  },
  blue: {
    pill: "bg-blue-500/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
    dot: "bg-blue-500",
  },
  zinc: {
    pill: "bg-zinc-500/10 text-zinc-700 dark:bg-zinc-500/15 dark:text-zinc-300",
    dot: "bg-zinc-500",
  },
} as const;

type Tono = keyof typeof tonos;

const estadoTono: Record<string, Tono> = {
  ACEPTADO: "emerald",
  OBSERVADO: "amber",
  RECHAZADO: "rose",
  ERROR_PREPARACION: "rose",
  PENDIENTE: "sky",
  PENDIENTE_ENVIO: "sky",
  ENVIANDO: "sky",
  POR_VERIFICAR: "amber",
  DADO_DE_BAJA: "zinc",
  REGISTRADO: "blue",
};

function tonoEstado(valor: string): Tono {
  return estadoTono[valor] ?? "zinc";
}

function etiquetaEstado(valor: string) {
  const conocida = etiquetas[valor];
  if (conocida) return conocida;
  const texto = valor.replaceAll("_", " ").toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const archivos: Record<
  ArchivoComprobante,
  { titulo: string; detalle: string; Icono: IconComponent; color: string }
> = {
  pdf: {
    titulo: "PDF",
    detalle: "Comprobante en PDF",
    Icono: FilePdf,
    color: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  },
  ticket: {
    titulo: "Ticket",
    detalle: "Ticket de venta",
    Icono: ReceiptText,
    color:
      "bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
  },
  xml: {
    titulo: "XML",
    detalle: "Archivo para SUNAT",
    Icono: FileText,
    color: "bg-sky-500/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  },
  cdr: {
    titulo: "CDR",
    detalle: "Constancia de recepción",
    Icono: FileCheck,
    color:
      "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  },
};
const tiposArchivo = Object.keys(archivos) as ArchivoComprobante[];

function parsearFecha(valor?: string | null): Date | null {
  if (!valor) return null;
  let texto = String(valor).trim();
  if (!texto) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    texto += "T12:00:00-05:00";
  } else if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(texto)) {
    texto = texto.replace(" ", "T") + "-05:00";
  }
  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function formatearFecha(valor?: string | null) {
  const fecha = parsearFecha(valor);
  return fecha ? fechaHora.format(fecha) : null;
}

function iniciales(nombre: string) {
  return nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("");
}

type Respuesta = {
  comprobantes: ComprobanteBeta[];
  historial: EventoComprobante[];
  ambiente: AmbienteFacturacion;
};

function CargandoDetalle() {
  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Cargando comprobante…</span>
      <Skeleton className="h-32 w-full rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

function ErrorDetalle({
  mensaje,
  onReintentar,
}: {
  mensaje: string;
  onReintentar: () => void;
}) {
  return (
    <div
      className={cn(
        panel,
        "flex flex-col items-center justify-center gap-3 px-6 py-14 text-center",
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle size={20} aria-hidden="true" />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-medium">
          No se pudo cargar el comprobante
        </p>
        <p className="max-w-md break-words text-xs text-muted-foreground">
          {mensaje}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onReintentar}>
        Reintentar
      </Button>
    </div>
  );
}

export default function ComprobanteDetallePage() {
  return (
    <Suspense fallback={<CargandoDetalle />}>
      <ComprobantePorRuta />
    </Suspense>
  );
}

function ComprobantePorRuta() {
  const { id } = useParams<{ id: string }>();
  const aviso = useSearchParams().get("aviso");
  return <DetalleComprobante key={`${id}:${aviso ?? ""}`} id={id} />;
}

function DetalleComprobante({ id }: { id: string }) {
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const item = datos?.comprobantes[0];
  const seguir = Boolean(item && intermedios.includes(item.estado));

  useEffect(() => {
    const control = new AbortController();
    const ruta = `/api/facturacion?comprobante=${encodeURIComponent(id)}`;
    async function cargar(silencioso: boolean) {
      try {
        const actual = await consultarLiquidaciones<Omit<Respuesta, "historial"> & { historial?: EventoComprobante[] | null }>(
          ruta,
          "No se pudo cargar el comprobante.",
          { signal: control.signal },
        );
        if (!control.signal.aborted) {
          setDatos({
            ...actual,
            historial: Array.isArray(actual.historial) ? actual.historial : [],
          });
        }
      } catch (fallo) {
        if (!control.signal.aborted && !silencioso) setError((fallo as Error).message);
      }
    }
    void cargar(false);
    const intervalo = seguir
      ? window.setInterval(() => {
          if (!document.hidden) void cargar(true);
        }, 15000)
      : undefined;
    return () => {
      control.abort();
      window.clearInterval(intervalo);
    };
  }, [id, intento, seguir]);

  function actualizar(comprobante: ComprobanteBeta) {
    setDatos((actuales) =>
      actuales ? { ...actuales, comprobantes: [comprobante] } : actuales,
    );
  }

  function reintentarCarga() {
    setError("");
    setIntento((n) => n + 1);
  }

  async function consultarEstado() {
    if (!item || !datos || ocupado) return;
    setOcupado(true);
    setError("");
    try {
      const { comprobante } = await consultarLiquidaciones<{
        comprobante: ComprobanteBeta;
      }>("/api/facturacion", "No se pudo actualizar el comprobante.", {
        method: "POST",
        body: JSON.stringify({
          comprobante: id,
          ambiente: datos.ambiente,
          accion:
            item.estado === "ERROR_PREPARACION" ? "reintentar" : "consultar",
        }),
      });
      actualizar(comprobante);
      setIntento((n) => n + 1);
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  function descargar(tipo: ArchivoComprobante) {
    setError("");
    void descargarComprobante(id, tipo).catch((fallo: Error) =>
      setError(fallo.message),
    );
  }

  if (!item && !error) return <CargandoDetalle />;

  const eventos: {
    clave: string;
    estado: string;
    etiqueta: string;
    fecha: string | null;
    mensaje: string | null;
  }[] = [];

  if (item && datos) {
    eventos.push({
      clave: "registro",
      estado: "REGISTRADO",
      etiqueta: "Comprobante registrado",
      fecha: formatearFecha(item.emision),
      mensaje: null,
    });
    datos.historial.forEach((evento, indice) => {
      eventos.push({
        clave: `${evento.estado}-${evento.fecha}-${indice}`,
        estado: evento.estado,
        etiqueta: etiquetaEstado(evento.estado),
        fecha: formatearFecha(evento.fecha),
        mensaje: evento.mensaje,
      });
    });
    if (
      !datos.historial.some((evento) => evento.estado === item.estado) &&
      item.estado !== "DADO_DE_BAJA"
    ) {
      eventos.push({
        clave: `estado-${item.estado}`,
        estado: item.estado,
        etiqueta: etiquetaEstado(item.estado),
        fecha: null,
        mensaje: item.mensaje,
      });
    }
  }

  const hayArchivos = item
    ? tiposArchivo.some((tipo) => item.archivos[tipo])
    : false;
  const accionVisible = item
    ? ["ERROR_PREPARACION", "ENVIANDO", "POR_VERIFICAR"].includes(item.estado)
    : false;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6">
      {!item && error && (
        <ErrorDetalle mensaje={error} onReintentar={reintentarCarga} />
      )}

      {item && datos && (
        <>
          <header className={cn(panel, "p-5")}>
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 text-white dark:bg-zinc-700">
                  {item.tipo === "BOLETA" ? (
                    <Receipt5 size={22} aria-hidden="true" />
                  ) : (
                    <Bill size={22} aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
                    <span>{item.tipo === "BOLETA" ? "Boleta" : "Factura"}</span>
                    <span aria-hidden="true">·</span>
                    <span>{etiquetaAmbienteFacturacion(datos.ambiente)}</span>
                  </div>
                  <h1 className="mt-1 text-2xl font-semibold tracking-tight break-all sm:text-[1.75rem]">
                    {numeroComprobante(item.serie, item.correlativo)}
                  </h1>
                  {formatearFecha(item.emision) && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Emitido el {formatearFecha(item.emision)}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex min-w-0 flex-col items-start gap-3 lg:items-end">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-3 py-1 text-xs font-medium",
                      tonos[tonoEstado(item.estado)].pill,
                    )}
                  >
                    {etiquetaEstado(item.estado)}
                  </span>
                  <span className="text-2xl font-semibold tracking-tight tabular-nums">
                    {dinero.format(Number(item.total))}
                  </span>
                </div>

                {(hayArchivos || accionVisible) && (
                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    {tiposArchivo
                      .filter((tipo) => item.archivos[tipo])
                      .map((tipo) => {
                        const meta = archivos[tipo];
                        const Icono = meta.Icono;
                        return (
                          <Button
                            key={tipo}
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1.5 rounded-lg text-xs"
                            onClick={() => descargar(tipo)}
                          >
                            <Icono size={14} aria-hidden="true" />
                            {meta.titulo}
                          </Button>
                        );
                      })}
                    {accionVisible && (
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          item.estado === "ERROR_PREPARACION"
                            ? "default"
                            : "outline"
                        }
                        disabled={ocupado}
                        onClick={() => void consultarEstado()}
                        className="h-8 gap-1.5 rounded-lg text-xs"
                      >
                        {ocupado ? (
                          <Spinner className="size-3.5" />
                        ) : (
                          <Refresh size={14} aria-hidden="true" />
                        )}
                        {ocupado
                          ? "Actualizando…"
                          : item.estado === "ERROR_PREPARACION"
                            ? "Reintentar envío"
                            : "Consultar resultado"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          {item.mensaje && (
            <div className="flex items-start gap-3 rounded-2xl bg-blue-500/[0.06] px-4 py-3 ring-1 ring-blue-500/15 dark:bg-blue-500/10">
              <InfoCircle
                size={17}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  Respuesta de SUNAT
                </p>
                <p className="mt-0.5 break-words text-sm">{item.mensaje}</p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive"
            >
              <AlertTriangle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
              <p className="min-w-0 flex-1 break-words">{error}</p>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <div className="space-y-4">
              <section className={cn(panel, "p-5")}>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                    <ShoppingBag size={17} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-medium">Pedidos incluidos</h2>
                    <p className="text-xs text-muted-foreground">
                      Prendas que forman parte de este comprobante
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {item.lineas.length}{" "}
                    {item.lineas.length === 1 ? "ítem" : "ítems"}
                  </span>
                </div>

                {item.lineas.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Este comprobante no tiene pedidos asociados.
                  </p>
                ) : (
                  <>
                    <ul className="mt-4 divide-y divide-border/60">
                      {item.lineas.map((linea) => (
                        <li
                          key={linea.pedidoId}
                          className="flex items-start justify-between gap-3 py-3 first:pt-0"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium break-words">
                              {linea.descripcion}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              <span>Código {linea.codigo}</span>
                              <Link
                                href={`/dashboard/pedidos/${linea.pedidoId}`}
                                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                              >
                                Ver pedido
                              </Link>
                            </div>
                          </div>
                          <span className="shrink-0 text-sm font-semibold tabular-nums">
                            {dinero.format(Number(linea.importe))}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-1 flex items-center justify-between gap-3 border-t pt-4">
                      <span className="text-sm text-muted-foreground">
                        Total del comprobante
                      </span>
                      <span className="text-lg font-semibold tabular-nums">
                        {dinero.format(Number(item.total))}
                      </span>
                    </div>
                  </>
                )}
              </section>

              <section className={cn(panel, "p-5")}>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <Users size={17} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-medium">Receptor</h2>
                    <p className="text-xs text-muted-foreground">
                      Datos del cliente en el comprobante
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white dark:bg-zinc-700">
                    {iniciales(item.cliente.nombre)}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-semibold break-words">
                      {item.cliente.nombre}
                    </p>
                    {item.cliente.documento !== "SIN_DOC" ? (
                      <p className="text-xs text-muted-foreground">
                        {item.cliente.documento} {item.cliente.numero}
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Sin documento registrado
                      </p>
                    )}
                    {item.cliente.direccion && (
                      <p className="text-xs break-words text-muted-foreground">
                        {item.cliente.direccion}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            </div>

            <div className="space-y-4">
              <section className={cn(panel, "p-5")}>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                    <History size={17} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-medium">
                      Historial de emisión
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Línea de tiempo del comprobante
                    </p>
                  </div>
                </div>
                <ol className="mt-4">
                  {eventos.map((evento, indice) => {
                    const tono = tonos[tonoEstado(evento.estado)];
                    const ultimo = indice === eventos.length - 1;
                    return (
                      <li
                        key={evento.clave}
                        className="relative flex gap-3 pb-4 last:pb-0"
                      >
                        {!ultimo && (
                          <span
                            aria-hidden="true"
                            className="absolute top-4 bottom-0 left-[3px] w-px bg-border"
                          />
                        )}
                        <span className="relative z-10 mt-1.5 flex size-2 shrink-0">
                          <span
                            className={cn(
                              "size-2 rounded-full ring-2 ring-[#f6f8f7] dark:ring-[#0f172a]",
                              tono.dot,
                            )}
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                            <p className="text-sm font-medium">
                              {evento.etiqueta}
                            </p>
                            {evento.fecha && (
                              <time className="text-[11px] text-muted-foreground">
                                {evento.fecha}
                              </time>
                            )}
                          </div>
                          {evento.mensaje && (
                            <p className="mt-1 text-xs leading-relaxed break-words text-muted-foreground">
                              {evento.mensaje}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>

              <BajaComprobantePanel
                comprobante={item}
                ambiente={datos.ambiente}
                onCambio={actualizar}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
