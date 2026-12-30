"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  History,
  ReceiptText,
  ShoppingBag,
  Users,
  Wallet,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FotoCliente } from "@/components/foto-cliente";
import type { DetalleCobro } from "@/lib/cobros-types";
import { etiquetaCuenta } from "@/lib/cuentas-cobro-types";
import {
  numeroComprobante,
  type ComprobantePedido,
} from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import type { Pedido } from "@/lib/pedidos-types";
import { usePedidos } from "@/lib/pedidos-provider";
import { cn } from "@/lib/utils";
import { AbonosDialog } from "../abonos-dialog";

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
const fechaCorta = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeZone: "America/Lima",
});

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

const estadoPedidoTono: Record<string, Tono> = {
  Pendiente: "amber",
  Pagado: "emerald",
  Anulado: "rose",
};

const estadoComprobanteTono: Record<string, Tono> = {
  ACEPTADO: "emerald",
  OBSERVADO: "amber",
  RECHAZADO: "rose",
  ERROR_PREPARACION: "rose",
  PENDIENTE: "sky",
  PENDIENTE_ENVIO: "sky",
  ENVIANDO: "sky",
  POR_VERIFICAR: "amber",
  DADO_DE_BAJA: "zinc",
};

const estadosComprobante: Record<string, string> = {
  PENDIENTE: "Pendiente de envío",
  PENDIENTE_ENVIO: "Pendiente de envío",
  ENVIANDO: "Enviando",
  POR_VERIFICAR: "Por verificar",
  ERROR_PREPARACION: "Error de preparación",
  ACEPTADO: "Aceptado",
  OBSERVADO: "Aceptado con observaciones",
  RECHAZADO: "Rechazado",
  DADO_DE_BAJA: "Dado de baja",
};

function etiquetaComprobante(valor: string) {
  const conocida = estadosComprobante[valor];
  if (conocida) return conocida;
  const texto = valor.replaceAll("_", " ").toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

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

function formatearFechaHora(valor?: string | null) {
  const fecha = parsearFecha(valor);
  return fecha ? fechaHora.format(fecha) : null;
}

function formatearFechaCorta(valor?: string | null) {
  const fecha = parsearFecha(valor);
  return fecha ? fechaCorta.format(fecha) : null;
}

function nombreMovimiento(tipo: string) {
  if (tipo === "Devolucion") return "Devolución";
  if (tipo === "Reversion") return "Reversión";
  return tipo;
}

type Detalle = {
  pedido: Pedido;
  cobro: DetalleCobro | null;
  comprobantes: ComprobantePedido[];
  registro: {
    creadoEn: string;
    creadoPor: number | null;
    cerradoEn: string | null;
    cerradoPor: number | null;
  };
};

function CargandoPedido() {
  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Cargando pedido…</span>
      <Skeleton className="h-32 w-full rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}

function ErrorPedido({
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
        <p className="text-sm font-medium">No se pudo cargar el pedido</p>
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

export default function PedidoDetallePage() {
  const { id } = useParams<{ id: string }>();
  return <DetallePedido key={id} id={id} />;
}

function DetallePedido({ id }: { id: string }) {
  const [datos, setDatos] = useState<Detalle | null>(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [abrirCobro, setAbrirCobro] = useState(false);
  const { pedidos, recargar } = usePedidos();

  useEffect(() => {
    const control = new AbortController();
    void consultarLiquidaciones<Detalle>(
      `/api/pedidos?id=${encodeURIComponent(id)}`,
      "No se pudo cargar el pedido.",
      { signal: control.signal },
    )
      .then((detalle) => {
        if (!control.signal.aborted) setDatos(detalle);
      })
      .catch((fallo: Error) => {
        if (!control.signal.aborted) setError(fallo.message);
      });
    return () => control.abort();
  }, [id, intento]);

  const pedido = datos?.pedido;
  const cobro = datos?.cobro;
  const puedeCobrar = Boolean(
    pedido &&
      ((pedido.estado === "Pendiente" && !pedido.regalo) ||
        pedido.grupoCobroId),
  );

  const fechaRegistro = datos
    ? formatearFechaHora(datos.registro.creadoEn)
    : null;
  const fechaCierre = datos
    ? formatearFechaHora(datos.registro.cerradoEn)
    : null;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6">
      {!pedido && error && (
        <ErrorPedido
          mensaje={error}
          onReintentar={() => {
            setError("");
            setIntento((n) => n + 1);
          }}
        />
      )}

      {!pedido && !error && <CargandoPedido />}

      {pedido && datos && (
        <>
          <header className={cn(panel, "p-5")}>
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 text-white dark:bg-zinc-700">
                  <ShoppingBag size={22} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
                    Pedido #{pedido.numero}
                  </h1>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>Código {pedido.codigo}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {pedido.live ? `@${pedido.live}` : "Registro manual"}
                    </span>
                    {fechaRegistro && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Registrado el {fechaRegistro}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-3 py-1 text-xs font-medium",
                      tonos[estadoPedidoTono[pedido.estado] ?? "zinc"].pill,
                    )}
                  >
                    {pedido.estado}
                  </span>
                  <span
                    className={cn(
                      "text-2xl font-semibold tracking-tight tabular-nums",
                      pedido.regalo &&
                        "text-emerald-600 dark:text-emerald-400",
                    )}
                  >
                    {pedido.regalo ? "Regalo" : dinero.format(pedido.total)}
                  </span>
                </div>
              </div>
            </div>
          </header>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive"
            >
              <AlertTriangle
                size={15}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <p className="min-w-0 flex-1 break-words">{error}</p>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div className="space-y-4">
              <section className={cn(panel, "p-5")}>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                    <Users size={17} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-medium">Cliente y prenda</h2>
                    <p className="text-xs text-muted-foreground">
                      Datos del comprador y de la prenda
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  {(pedido.cliente || pedido.clienteId) && (
                    <FotoCliente
                      id={pedido.clienteId}
                      nombre={pedido.cliente ?? "Cliente"}
                      disponible={pedido.clienteTieneFoto}
                      size={40}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate text-sm",
                        pedido.cliente
                          ? "font-semibold"
                          : "text-muted-foreground",
                      )}
                    >
                      {pedido.cliente ?? "Sin cliente registrado"}
                    </p>
                    {pedido.clienteId && (
                      <p className="truncate text-xs text-muted-foreground">
                        Cliente #{pedido.clienteId}
                      </p>
                    )}
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    ["Conjunto", pedido.conjunto, undefined],
                    ["Tipo de prenda", pedido.tipo, undefined],
                    ["Color", pedido.color, undefined],
                    ["Talla", pedido.talla, undefined],
                    [
                      "Origen",
                      pedido.live ? `@${pedido.live}` : "Registro manual",
                      undefined,
                    ],
                    [
                      "Importe",
                      pedido.regalo
                        ? "Regalo"
                        : dinero.format(pedido.total),
                      pedido.regalo
                        ? "text-emerald-600 dark:text-emerald-400"
                        : undefined,
                    ],
                  ].map(([titulo, valor, clase]) => (
                    <div
                      key={titulo as string}
                      className="min-w-0 rounded-xl bg-background/70 px-3 py-2.5"
                    >
                      <dt className="text-[11px] text-muted-foreground">
                        {titulo}
                      </dt>
                      <dd
                        className={cn(
                          "mt-0.5 text-sm font-medium break-words",
                          clase,
                        )}
                      >
                        {(valor as string) || "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className={cn(panel, "p-5")}>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
                    <ReceiptText size={17} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-medium">Comprobantes</h2>
                    <p className="text-xs text-muted-foreground">
                      Documentos electrónicos asociados al pedido
                    </p>
                  </div>
                  {datos.comprobantes.length > 0 && (
                    <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {datos.comprobantes.length}
                    </span>
                  )}
                </div>

                {datos.comprobantes.length ? (
                  <ul className="mt-4 space-y-2">
                    {datos.comprobantes.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/dashboard/comprobantes/${item.id}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background/60 px-3 py-2.5 transition-colors hover:bg-background focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium">
                              {item.tipo === "BOLETA" ? "Boleta" : "Factura"}{" "}
                              {numeroComprobante(
                                item.serie,
                                item.correlativo,
                              )}
                            </p>
                            {formatearFechaCorta(item.emision) && (
                              <p className="text-[11px] text-muted-foreground">
                                Emitido el {formatearFechaCorta(item.emision)}
                              </p>
                            )}
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
                              tonos[
                                estadoComprobanteTono[item.estado] ?? "zinc"
                              ].pill,
                            )}
                          >
                            {etiquetaComprobante(item.estado)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-xl bg-background/60 px-3 py-3 text-xs text-muted-foreground">
                    Este pedido aún no tiene comprobantes.
                  </p>
                )}
              </section>

              <section className={cn(panel, "p-5")}>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                    <History size={17} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-medium">Historial del pedido</h2>
                    <p className="text-xs text-muted-foreground">
                      Línea de tiempo del pedido
                    </p>
                  </div>
                </div>

                <ol className="mt-4">
                  {(() => {
                    const eventos: {
                      clave: string;
                      etiqueta: string;
                      detalle: string;
                      tono: Tono;
                    }[] = [
                      {
                        clave: "registro",
                        etiqueta: "Pedido registrado",
                        detalle: [
                          fechaRegistro,
                          datos.registro.creadoPor
                            ? `Usuario #${datos.registro.creadoPor}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · "),
                        tono: "blue",
                      },
                    ];
                    if (datos.registro.cerradoEn) {
                      eventos.push({
                        clave: "cierre",
                        etiqueta:
                          pedido.estado === "Anulado"
                            ? "Pedido anulado"
                            : "Pedido pagado",
                        detalle: [
                          fechaCierre,
                          datos.registro.cerradoPor
                            ? `Usuario #${datos.registro.cerradoPor}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · "),
                        tono:
                          pedido.estado === "Anulado" ? "rose" : "emerald",
                      });
                    }
                    return eventos.map((evento, indice) => {
                      const tono = tonos[evento.tono];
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
                            <p className="text-sm font-medium">
                              {evento.etiqueta}
                            </p>
                            {evento.detalle && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {evento.detalle}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    });
                  })()}
                </ol>
              </section>
            </div>

            <section className={cn(panel, "space-y-4 self-start p-5")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <Wallet size={17} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-medium">Historial de pagos</h2>
                    <p className="text-xs text-muted-foreground">
                      Pagos, abonos y saldos del pedido
                    </p>
                  </div>
                </div>
                {puedeCobrar && (
                  <Button
                    variant={
                      pedido.estado === "Pendiente" ? "default" : "outline"
                    }
                    size="sm"
                    className="shrink-0"
                    onClick={() => {
                      if (pedido.grupoCobroId) void recargar();
                      setAbrirCobro(true);
                    }}
                  >
                    {pedido.estado === "Pendiente"
                      ? "Registrar pago"
                      : "Ver cobro"}
                  </Button>
                )}
              </div>

              {cobro && (
                <>
                  <dl className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-background/70 px-3 py-2.5">
                      <dt className="text-[11px] text-muted-foreground">
                        Recibido en el cobro
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {dinero.format(cobro.recibido / 100)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-background/70 px-3 py-2.5">
                      <dt className="text-[11px] text-muted-foreground">
                        Saldo del cobro
                      </dt>
                      <dd
                        className={cn(
                          "mt-0.5 text-sm font-semibold tabular-nums",
                          cobro.porCobrar > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400",
                        )}
                      >
                        {dinero.format(cobro.porCobrar / 100)}
                      </dd>
                    </div>
                  </dl>

                  {cobro.prendas.length > 1 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Pedidos del mismo cobro
                      </p>
                      <ul className="flex flex-wrap gap-1.5">
                        {cobro.prendas.map((prenda) => (
                          <li key={prenda.id}>
                            {prenda.id === id ? (
                              <span className="inline-flex rounded-full bg-blue-500/10 px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-400">
                                Código {prenda.codigo} · #{prenda.id}
                              </span>
                            ) : (
                              <Link
                                href={`/dashboard/pedidos/${prenda.id}`}
                                className="inline-flex rounded-full bg-background/70 px-2.5 py-1 text-[11px] font-medium ring-1 ring-border transition-colors hover:bg-background"
                              >
                                Código {prenda.codigo} · #{prenda.id}
                              </Link>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {cobro.movimientos.length > 0 ? (
                    <ul className="divide-y divide-border/60">
                      {cobro.movimientos.map((movimiento) => {
                        const salida =
                          movimiento.tipo === "Devolucion" ||
                          movimiento.tipo === "Reversion";
                        const fechaMovimiento =
                          formatearFechaCorta(movimiento.fecha) ??
                          formatearFechaCorta(
                            movimiento.registradoEn.slice(0, 10),
                          );
                        return (
                          <li
                            key={movimiento.id}
                            className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium">
                                {nombreMovimiento(movimiento.tipo)}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {[fechaMovimiento, movimiento.metodo]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                              {movimiento.referencia && (
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  Operación {movimiento.referencia}
                                </p>
                              )}
                              {movimiento.cuenta && (
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  {etiquetaCuenta(movimiento.cuenta)}
                                </p>
                              )}
                            </div>
                            <span
                              className={cn(
                                "shrink-0 text-sm font-semibold tabular-nums",
                                salida
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-emerald-600 dark:text-emerald-400",
                              )}
                            >
                              {salida ? "−" : "+"}
                              {dinero.format(movimiento.monto / 100)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="rounded-xl bg-background/60 px-3 py-3 text-xs text-muted-foreground">
                      Este cobro aún no tiene movimientos.
                    </p>
                  )}
                </>
              )}

              {!cobro &&
                (pedido.pago ? (
                  <dl className="grid grid-cols-2 gap-2">
                    {[
                      ["Método", pedido.pago.metodo],
                      [
                        "Fecha de operación",
                        formatearFechaCorta(pedido.pago.fechaOperacion) ??
                          pedido.pago.fechaOperacion,
                      ],
                      ["Número de operación", pedido.pago.codigoOperacion],
                      ["Cuenta", etiquetaCuenta(pedido.pago.cuenta)],
                    ].map(([titulo, valor]) => (
                      <div
                        key={titulo}
                        className="min-w-0 rounded-xl bg-background/70 px-3 py-2.5"
                      >
                        <dt className="text-[11px] text-muted-foreground">
                          {titulo}
                        </dt>
                        <dd className="mt-0.5 text-sm font-medium break-words">
                          {valor || "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="rounded-xl bg-background/60 px-3 py-3 text-xs text-muted-foreground">
                    Este pedido aún no tiene pagos registrados.
                  </p>
                ))}
            </section>
          </div>

          {abrirCobro && (
            <AbonosDialog
              grupoId={pedido.grupoCobroId}
              iniciarPago={pedido.estado === "Pendiente"}
              seleccion={pedido.grupoCobroId ? [] : [pedido]}
              pedidos={pedidos}
              onClose={() => setAbrirCobro(false)}
              onGuardado={() => {
                setError("");
                setIntento((n) => n + 1);
                if (pedido.grupoCobroId) void recargar();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
