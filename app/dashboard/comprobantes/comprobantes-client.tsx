"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bill,
  Clock,
  Eye,
  MoreH,
  Receipt5,
  Refresh,
  Search,
  Shield,
  TickSquare,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { SelectorPeriodoListado } from "@/components/selector-periodo-listado";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  etiquetaAmbienteFacturacion,
  numeroComprobante,
  type AmbienteFacturacion,
  type ComprobanteBeta,
  type TipoComprobante,
} from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { rangoPeriodoListado, type PeriodoListado } from "@/lib/periodo-listado";
import { cn } from "@/lib/utils";

const panel =
  "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";

const PAGE_SIZE = 8;
const MOBILE_PAGE_SIZE = 5;

const dinero = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "set",
  "oct",
  "nov",
  "dic",
];

type TabComprobantes = "todos" | "boletas" | "facturas" | "pendientes";
const pendienteEnvio = (estado: string) => estado === "PENDIENTE_ENVIO" || estado === "PENDIENTE";

const estadoStyles: Record<string, string> = {
  ACEPTADO:
    "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  OBSERVADO:
    "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  POR_VERIFICAR:
    "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  RECHAZADO:
    "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
  ERROR_PREPARACION:
    "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
  PENDIENTE:
    "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  PENDIENTE_ENVIO:
    "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  ENVIANDO: "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
};

const estadoNeutro =
  "bg-zinc-500/10 text-zinc-600 dark:bg-zinc-500/15 dark:text-zinc-400";

const etiquetasEstado: Record<string, string> = {
  ACEPTADO: "Aceptado",
  OBSERVADO: "Observado",
  RECHAZADO: "Rechazado",
  ERROR_PREPARACION: "Error de preparación",
  PENDIENTE: "Pendiente de envío",
  PENDIENTE_ENVIO: "Pendiente de envío",
  ENVIANDO: "Enviando",
  POR_VERIFICAR: "Por verificar",
};

function etiquetaEstado(valor: string) {
  const conocida = etiquetasEstado[valor];
  if (conocida) return conocida;
  const texto = valor.replaceAll("_", " ").toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function nombreTipo(tipo: TipoComprobante) {
  return tipo === "BOLETA" ? "Boleta" : "Factura";
}

function formatearFecha(iso?: string) {
  if (!iso) return "—";
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return iso.slice(0, 10);
  return `${String(day).padStart(2, "0")} ${MESES[month - 1]} ${year}`;
}

function IconoTipo({ tipo }: { tipo: TipoComprobante }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white dark:bg-zinc-700">
      {tipo === "BOLETA" ? (
        <Receipt5 size={16} aria-hidden="true" />
      ) : (
        <Bill size={16} aria-hidden="true" />
      )}
    </span>
  );
}

function CargandoComprobantes() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="divide-y sm:hidden">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="flex items-start gap-3 px-4 py-3.5">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-3 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
              <div className="flex items-center justify-between gap-2 py-1">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-8 w-full rounded-md" />
            </div>
          </div>
        ))}
      </div>

      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Comprobante</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead className="hidden lg:table-cell">Fecha</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-10 pr-4">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 4 }).map((_, index) => (
              <TableRow key={index}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <Skeleton className="h-3.5 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    <Skeleton className="h-4 w-20" />
                  </div>
                </TableCell>
                <TableCell className="w-10 pr-4">
                  <div className="flex justify-end">
                    <Skeleton className="size-8 rounded-lg" />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function ErrorComprobantes({
  mensaje,
  onReintentar,
}: {
  mensaje: string;
  onReintentar: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle size={18} />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-medium">
          No se pudieron cargar los comprobantes
        </p>
        <p className="max-w-sm text-xs text-muted-foreground">{mensaje}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onReintentar}>
        <Refresh size={15} />
        Reintentar
      </Button>
    </div>
  );
}

export default function Comprobantes() {
  const busqueda = useSearchParams();
  const [lista, setLista] = useState<ComprobanteBeta[] | null>(null);
  const [ambiente, setAmbiente] = useState<AmbienteFacturacion | null>(null);
  const enlaceComprobante = busqueda.get("comprobante");
  const router = useRouter();
  useEffect(() => {
    if (enlaceComprobante && /^[0-9a-f-]{36}$/.test(enlaceComprobante)) {
      router.replace(`/dashboard/comprobantes/${enlaceComprobante}`);
    }
  }, [enlaceComprobante, router]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [tab, setTab] = useState<TabComprobantes>("todos");
  const [periodo, setPeriodo] = useState<PeriodoListado>("hoy");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [visibles, setVisibles] = useState(MOBILE_PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const seguirEnvios = lista?.some((item) => item.bajaPendiente || pendienteEnvio(item.estado) ||
    item.estado === "ENVIANDO" || item.estado === "POR_VERIFICAR") ?? false;

  useEffect(() => {
    const control = new AbortController();
    void consultarLiquidaciones<{
      comprobantes: ComprobanteBeta[];
      ambiente: AmbienteFacturacion;
    }>("/api/facturacion", "No se pudieron cargar los comprobantes.", {
      signal: control.signal,
    })
      .then((datos) => {
        if (control.signal.aborted) return;
        setLista(datos.comprobantes);
        setAmbiente(datos.ambiente);
        setError("");
      })
      .catch((fallo: unknown) => {
        if (!control.signal.aborted) {
          setError(
            fallo instanceof Error
              ? fallo.message
              : "No se pudieron cargar los comprobantes.",
          );
        }
      })
      .finally(() => {
        if (!control.signal.aborted) setCargando(false);
      });
    return () => control.abort();
  }, [intento]);

  useEffect(() => {
    if (!seguirEnvios) return;
    const control = new AbortController();
    let consultando = false;
    const intervalo = window.setInterval(async () => {
      if (consultando || document.hidden) return;
      consultando = true;
      try {
        const respuesta = await consultarLiquidaciones<{ comprobantes: ComprobanteBeta[]; ambiente: AmbienteFacturacion }>(
          "/api/facturacion", "No se pudo actualizar el estado de los comprobantes.", { signal: control.signal },
        );
        if (!control.signal.aborted) {
          setLista(respuesta.comprobantes);
          setAmbiente(respuesta.ambiente);
        }
      } catch {
        // Conservar los comprobantes visibles hasta la siguiente consulta.
      } finally {
        consultando = false;
      }
    }, 15000);
    return () => {
      window.clearInterval(intervalo);
      control.abort();
    };
  }, [seguirEnvios]);

  function recargar() {
    setCargando(true);
    setError("");
    setIntento((actual) => actual + 1);
  }

  function resetView() {
    setPage(0);
    setVisibles(MOBILE_PAGE_SIZE);
  }

  function cambiarTab(id: TabComprobantes) {
    setTab(id);
    resetView();
  }

  function cambiarQuery(valor: string) {
    setQuery(valor);
    resetView();
  }

  const { desde, hasta } = rangoPeriodoListado(periodo);
  const datos = (lista ?? []).filter((item) => {
    const fecha = item.emision.slice(0, 10);
    return fecha >= desde && fecha <= hasta;
  });
  const total = datos.length;
  const aceptados = datos.filter((item) => item.estado === "ACEPTADO").length;
  const porRevisar = total - aceptados;
  const etiquetaAmbiente = ambiente
    ? ambiente === "BETA"
      ? "Beta"
      : "Producción"
    : null;

  const valorResumen = (valor: number) =>
    lista ? valor.toString() : error ? "—" : "…";

  const resumen = [
    {
      label: "Comprobantes",
      value: valorResumen(total),
      icon: <Receipt5 size={16} />,
    },
    {
      label: "Aceptados",
      value: valorResumen(aceptados),
      icon: <TickSquare size={16} />,
    },
    {
      label: "Por revisar",
      value: valorResumen(porRevisar),
      icon: <Clock size={16} />,
    },
    {
      label: "Ambiente",
      value: etiquetaAmbiente ?? (error ? "—" : "…"),
      icon: <Shield size={16} />,
    },
  ];

  const tabs: { id: TabComprobantes; label: string; count: number }[] = [
    { id: "todos", label: "Todos", count: total },
    { id: "pendientes", label: "Pendientes de envío", count: datos.filter((item) => pendienteEnvio(item.estado)).length },
    {
      id: "boletas",
      label: "Boletas",
      count: datos.filter((item) => item.tipo === "BOLETA").length,
    },
    {
      id: "facturas",
      label: "Facturas",
      count: datos.filter((item) => item.tipo === "FACTURA").length,
    },
  ];

  const consulta = query.trim().toLowerCase();
  const filtrados = datos
    .filter((item) => {
      if (tab === "boletas") return item.tipo === "BOLETA";
      if (tab === "facturas") return item.tipo === "FACTURA";
      if (tab === "pendientes") return pendienteEnvio(item.estado);
      return true;
    })
    .filter((item) => {
      if (!consulta) return true;
      const texto = [
        numeroComprobante(item.serie, item.correlativo),
        nombreTipo(item.tipo),
        item.cliente.nombre,
        item.cliente.documento,
        item.cliente.numero,
        etiquetaEstado(item.estado),
        formatearFecha(item.emision),
      ]
        .join(" ")
        .toLowerCase();
      return texto.includes(consulta);
    });

  const pageCount = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * PAGE_SIZE;
  const desktopRows = filtrados.slice(start, start + PAGE_SIZE);
  const mobileRows = filtrados.slice(0, visibles);
  const hasMoreMobile = visibles < filtrados.length;
  const cargandoInicial = cargando && !lista;

  useEffect(() => {
    const elemento = sentinelRef.current;
    if (!elemento || !hasMoreMobile) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibles((prev) =>
            Math.min(prev + MOBILE_PAGE_SIZE, filtrados.length),
          );
        }
      },
      { rootMargin: "0px" },
    );

    observer.observe(elemento);
    return () => observer.disconnect();
  }, [hasMoreMobile, filtrados.length, visibles]);

  const mensajeVacio =
    lista?.length === 0
      ? "Todavía no hay comprobantes."
      : datos.length === 0
        ? "No hay comprobantes en este período."
        : "No se encontraron comprobantes con esos filtros.";

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      <Card className={cn(panel, "gap-0 py-0")}>
        <div className="grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <SelectorPeriodoListado
            periodo={periodo}
            onChange={(valor) => {
              setPeriodo(valor);
              resetView();
            }}
            className="min-w-0 sm:px-2 lg:px-4"
          />
          {resumen.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-2 px-4 py-3"
              title={
                item.label === "Ambiente" && ambiente
                  ? etiquetaAmbienteFacturacion(ambiente)
                  : undefined
              }
            >
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-1 truncate text-lg font-semibold tracking-tight tabular-nums">
                  {item.value}
                </p>
              </div>
              <span className="mt-0.5 text-muted-foreground">{item.icon}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="w-full">
        <div className="sticky top-14 z-10 flex flex-col gap-2 bg-background px-3 py-3 sm:static sm:flex-row sm:items-center sm:px-2 sm:py-2">
          <div className="order-2 flex items-center gap-1 overflow-x-auto sm:order-1">
            {tabs.map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                onClick={() => cambiarTab(item.id)}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3 text-[13px] text-muted-foreground",
                  tab === item.id &&
                    "bg-zinc-200/80 text-zinc-900 hover:bg-zinc-200/80 dark:bg-white/10 dark:text-white",
                )}
              >
                {item.label}
                <span className="ml-1.5 text-[11px] opacity-60">
                  {lista ? item.count : "·"}
                </span>
              </Button>
            ))}
          </div>

          <div className="order-1 flex w-full items-center gap-2 sm:order-2 sm:ml-auto sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-60 sm:flex-none">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground sm:left-2.5 sm:size-[15px]"
              />
              <Input
                value={query}
                onChange={(event) => cambiarQuery(event.target.value)}
                placeholder="Buscar comprobante o cliente"
                aria-label="Buscar comprobante"
                className="h-10 rounded-full border-transparent bg-muted/70 pl-10 sm:h-8 sm:rounded-md sm:border-input sm:bg-transparent sm:pl-8"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={recargar}
              disabled={cargando}
              aria-label="Recargar comprobantes"
              className="h-10 w-10 shrink-0 rounded-full p-0 sm:h-8 sm:w-auto sm:rounded-md sm:px-3"
            >
              <Refresh
                size={15}
                className={cn(cargando && "animate-spin")}
                data-icon="inline-start"
              />
              <span className="hidden sm:inline">Recargar</span>
            </Button>
          </div>
        </div>

        {error && lista && (
          <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive sm:mx-2">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <p className="min-w-0 flex-1">
              No se pudo actualizar la lista: {error}
            </p>
            <button
              type="button"
              onClick={recargar}
              className="shrink-0 font-medium underline underline-offset-2"
            >
              Reintentar
            </button>
          </div>
        )}

        <CardContent className="px-0">
          {cargandoInicial ? (
            <CargandoComprobantes />
          ) : error && !lista ? (
            <ErrorComprobantes mensaje={error} onReintentar={recargar} />
          ) : (
            <>
              <div className="divide-y sm:hidden">
                {mobileRows.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 px-4 py-3.5"
                  >
                    <IconoTipo tipo={item.tipo} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/dashboard/comprobantes/${item.id}`}
                          className="truncate text-left text-sm font-semibold hover:underline focus-visible:underline focus-visible:outline-none"
                        >
                          {numeroComprobante(item.serie, item.correlativo)}
                        </Link>
                      </div>
                      <p className="truncate text-[13px] text-muted-foreground">
                        {nombreTipo(item.tipo)} · {formatearFecha(item.emision)}
                      </p>
                      <p className="mt-1 truncate text-[13px] text-muted-foreground">
                        {item.cliente.nombre}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-medium",
                            estadoStyles[item.estado] ?? estadoNeutro,
                          )}
                        >
                          {etiquetaEstado(item.estado)}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 py-1">
                        <span className="text-[11px] text-muted-foreground">
                          Total
                        </span>
                        <span className="text-xs font-semibold tabular-nums">
                          {dinero.format(Number(item.total))}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          aria-label={`Ver detalle de ${numeroComprobante(item.serie, item.correlativo)}`}
                          className="h-8 flex-1"
                        >
                          <Link href={`/dashboard/comprobantes/${item.id}`}><Eye size={14} /> Ver detalle</Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}

                {mobileRows.length === 0 && (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {mensajeVacio}
                  </p>
                )}
              </div>

              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Comprobante</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="hidden lg:table-cell">
                        Fecha
                      </TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="w-10 pr-4">
                        <span className="sr-only">Acciones</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {desktopRows.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="pl-4">
                          <div className="flex items-center gap-3">
                            <IconoTipo tipo={item.tipo} />
                            <div className="min-w-0">
                              <Link
                                href={`/dashboard/comprobantes/${item.id}`}
                                className="block max-w-full truncate text-left font-medium hover:underline focus-visible:underline focus-visible:outline-none"
                              >
                                {numeroComprobante(
                                  item.serie,
                                  item.correlativo,
                                )}
                              </Link>
                              <p className="truncate text-xs text-muted-foreground">
                                {nombreTipo(item.tipo)}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="min-w-0">
                            <p className="max-w-52 truncate font-medium">
                              {item.cliente.nombre}
                            </p>
                            {item.cliente.documento !== "SIN_DOC" && <p className="truncate text-xs text-muted-foreground">
                              {item.cliente.documento} {item.cliente.numero}
                            </p>}
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground lg:table-cell">
                          {formatearFecha(item.emision)}
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                              estadoStyles[item.estado] ?? estadoNeutro,
                            )}
                          >
                            {etiquetaEstado(item.estado)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {dinero.format(Number(item.total))}
                        </TableCell>
                        <TableCell className="w-10 pr-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Acciones para ${numeroComprobante(item.serie, item.correlativo)}`}
                              >
                                <MoreH size={16} weight="Filled" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuLabel className="truncate">
                                {numeroComprobante(
                                  item.serie,
                                  item.correlativo,
                                )}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem asChild>
                                <Link href={`/dashboard/comprobantes/${item.id}`}><Eye size={16} /> Ver detalle</Link>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}

                    {desktopRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          {mensajeVacio}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              <div
                ref={sentinelRef}
                className="h-px w-full"
                aria-hidden="true"
              />
            </>
          )}
        </CardContent>

        {!cargandoInicial &&
          !(error && !lista) &&
          (pageCount > 1 || hasMoreMobile) && (
            <CardFooter
              className={cn(
                "flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
                pageCount > 1 ? "border-t" : "border-t-0 sm:hidden",
              )}
            >
              {pageCount > 1 && (
                <p className="text-xs text-muted-foreground">
                  <span className="sm:hidden">
                    Mostrando {mobileRows.length} de {filtrados.length}
                  </span>
                  <span className="hidden sm:inline">
                    Mostrando {filtrados.length === 0 ? 0 : start + 1}–
                    {Math.min(start + PAGE_SIZE, filtrados.length)} de{" "}
                    {filtrados.length}
                  </span>
                </p>
              )}

              {hasMoreMobile && (
                <div className="flex items-center gap-2 sm:hidden">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setVisibles((value) =>
                        Math.min(value + MOBILE_PAGE_SIZE, filtrados.length),
                      )
                    }
                  >
                    Cargar más
                  </Button>
                </div>
              )}

              {pageCount > 1 && (
                <div className="hidden items-center gap-2 sm:flex">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((value) => Math.max(0, value - 1))}
                    disabled={currentPage === 0}
                  >
                    Anterior
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {currentPage + 1} / {pageCount}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((value) => Math.min(pageCount - 1, value + 1))
                    }
                    disabled={currentPage >= pageCount - 1}
                  >
                    Siguiente
                  </Button>
                </div>
              )}
            </CardFooter>
          )}
      </div>

    </div>
  );
}

