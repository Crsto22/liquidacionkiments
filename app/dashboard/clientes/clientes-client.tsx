"use client";

import { NuevoClienteDialog } from "@/components/nuevo-cliente-dialog";

import { useEffect, useMemo, useRef, useState } from "react";
import { FotoCliente } from "@/components/foto-cliente";
import { EditorFacturacionCliente } from "@/components/facturacion-cliente";
import {
  AlertTriangle,
  Eye,
  MoreH,
  Refresh,
  Search,
  ShoppingBag,
  UserAdd,
  UserCheck,
  Users,
  Users2,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { usePedidos } from "@/lib/pedidos-provider";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import type { Cliente, EstadoPedido, Pedido } from "@/lib/pedidos-types";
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

type TipoCliente = "Nuevo" | "Recurrente";
type TabClientes = "todos" | "nuevos" | "recurrentes" | "conPedidos";

type ClienteVista = Cliente & {
  pedidosLista: Pedido[];
  pedidosCount: number;
  totalPagado: number;
  ultimaCompra?: string;
  tipo: TipoCliente;
};

const tipoStyles: Record<TipoCliente, string> = {
  Nuevo: "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  Recurrente:
    "bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400",
};

const estadoPedidoStyles: Record<EstadoPedido, string> = {
  Pendiente:
    "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  Pagado:
    "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  Anulado:
    "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
};

function formatearFecha(iso?: string) {
  if (!iso) return "—";
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return "—";
  return `${String(day).padStart(2, "0")} ${MESES[month - 1]} ${year}`;
}

function CargandoClientes() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="divide-y sm:hidden">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-start gap-3 px-4 py-3.5">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-3 w-3/5" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>

      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Cliente</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Pedidos</TableHead>
              <TableHead className="text-right">Total pagado</TableHead>
              <TableHead className="hidden lg:table-cell">
                Última compra
              </TableHead>
              <TableHead className="w-10 pr-4">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 5 }).map((_, index) => (
              <TableRow key={index}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-36" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    <Skeleton className="h-4 w-8" />
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    <Skeleton className="h-4 w-20" />
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <Skeleton className="h-3.5 w-24" />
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

function ErrorClientes({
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
          No se pudieron cargar los clientes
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

export default function ClientesPage() {
  const {
    pedidos,
    cobros,
    cargando: cargandoPedidos,
    error: errorPedidos,
    recargar: recargarPedidos,
  } = usePedidos();

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargandoClientes, setCargandoClientes] = useState(true);
  const [errorClientes, setErrorClientes] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [tab, setTab] = useState<TabClientes>("todos");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [visibles, setVisibles] = useState(MOBILE_PAGE_SIZE);
  const [nuevoCliente, setNuevoCliente] = useState(false);
  const [detalle, setDetalle] = useState<ClienteVista | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function cargar() {
      try {
        const datos = await consultarLiquidaciones<{ clientes: Cliente[] }>(
          "/api/clientes",
          "No se pudieron cargar los clientes.",
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        setClientes(datos.clientes);
        setErrorClientes(null);
      } catch (error) {
        if (!controller.signal.aborted) {
          setErrorClientes(
            error instanceof Error
              ? error.message
              : "No se pudieron cargar los clientes.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setCargandoClientes(false);
      }
    }

    void cargar();
    return () => controller.abort();
  }, [intento]);

  const filas = useMemo<ClienteVista[]>(() => {
    const cobroPorId = new Map(cobros.map((cobro) => [cobro.id, cobro.recibido]));
    const fichasPorCobro = new Map<string, Set<string | undefined>>();
    const pedidosPorCliente = new Map<string, Pedido[]>();
    for (const pedido of pedidos) {
      if (pedido.grupoCobroId && pedido.estado !== "Anulado") {
        const fichas = fichasPorCobro.get(pedido.grupoCobroId) ?? new Set();
        fichas.add(pedido.clienteId);
        fichasPorCobro.set(pedido.grupoCobroId, fichas);
      }
      if (!pedido.clienteId) continue;
      const lista = pedidosPorCliente.get(pedido.clienteId);
      if (lista) lista.push(pedido);
      else pedidosPorCliente.set(pedido.clienteId, [pedido]);
    }

    return clientes.map((cliente) => {
      const pedidosLista = pedidosPorCliente.get(cliente.id) ?? [];
      const grupos = new Set(pedidosLista.flatMap((pedido) =>
        pedido.grupoCobroId && fichasPorCobro.get(pedido.grupoCobroId)?.size === 1 ? [pedido.grupoCobroId] : []));
      const abonosNetos = [...grupos].reduce((suma, grupoId) => suma + (cobroPorId.get(grupoId) ?? 0), 0);
      const pagosCompletos = pedidosLista.reduce((suma, pedido) =>
        suma + ((!pedido.grupoCobroId || !grupos.has(pedido.grupoCobroId)) && pedido.estado === "Pagado"
          ? Math.round(pedido.total * 100) : 0), 0);
      const totalPagado = (abonosNetos + pagosCompletos) / 100;
      const ultimaCompra = pedidosLista
        .map((pedido) => pedido.fechaISO)
        .filter(Boolean)
        .sort()
        .at(-1);

      return {
        ...cliente,
        pedidosLista,
        pedidosCount: pedidosLista.length,
        totalPagado,
        ultimaCompra,
        tipo: pedidosLista.length >= 2 ? "Recurrente" : "Nuevo",
      };
    });
  }, [clientes, cobros, pedidos]);

  const cargando = cargandoClientes || cargandoPedidos;
  const cargandoInicial = cargando && clientes.length === 0;
  const errorCarga = errorClientes ?? errorPedidos;

  const totalClientes = filas.length;
  const nuevos = filas.filter((fila) => fila.tipo === "Nuevo").length;
  const recurrentes = filas.filter(
    (fila) => fila.tipo === "Recurrente",
  ).length;
  const conPedidos = filas.filter((fila) => fila.pedidosCount > 0).length;

  const valorResumen = (valor: number) =>
    cargandoInicial ? "…" : valor.toString();

  const resumen = [
    {
      label: "Clientes totales",
      value: valorResumen(totalClientes),
      icon: <Users size={16} />,
    },
    {
      label: "Nuevos",
      value: valorResumen(nuevos),
      icon: <UserAdd size={16} />,
    },
    {
      label: "Recurrentes",
      value: valorResumen(recurrentes),
      icon: <UserCheck size={16} />,
    },
    {
      label: "Con pedidos",
      value: valorResumen(conPedidos),
      icon: <ShoppingBag size={16} />,
    },
  ];

  const tabs: { id: TabClientes; label: string; count: number }[] = [
    { id: "todos", label: "Todos", count: totalClientes },
    { id: "nuevos", label: "Nuevos", count: nuevos },
    { id: "recurrentes", label: "Recurrentes", count: recurrentes },
    { id: "conPedidos", label: "Con pedidos", count: conPedidos },
  ];

  const consulta = query.trim().toLowerCase();

  const filtrados = useMemo(
    () =>
      filas.filter((fila) => {
        if (tab === "nuevos" && fila.tipo !== "Nuevo") return false;
        if (tab === "recurrentes" && fila.tipo !== "Recurrente") {
          return false;
        }
        if (tab === "conPedidos" && fila.pedidosCount === 0) return false;
        if (!consulta) return true;
        return (
          fila.nombre.toLowerCase().includes(consulta) ||
          fila.facturacion?.numero.includes(consulta) ||
          fila.codigos?.some((codigo) => codigo.includes(consulta))
        );
      }),
    [filas, tab, consulta],
  );

  const pageCount = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * PAGE_SIZE;
  const desktopRows = filtrados.slice(start, start + PAGE_SIZE);
  const mobileRows = filtrados.slice(0, visibles);
  const hasMoreMobile = visibles < filtrados.length;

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

  function resetView() {
    setPage(0);
    setVisibles(MOBILE_PAGE_SIZE);
  }

  function cambiarTab(id: TabClientes) {
    setTab(id);
    resetView();
  }

  function cambiarQuery(valor: string) {
    setQuery(valor);
    resetView();
  }

  function recargar() {
    setCargandoClientes(true);
    setIntento((value) => value + 1);
    void recargarPedidos();
  }

  function abrirNuevoCliente() {
    setNuevoCliente(true);
  }

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      <Card className={cn(panel, "gap-0 py-0")}>
        <div className="grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-2 px-4 py-3 text-sm font-medium">
            <Users2 size={16} />
            Clientes
          </div>
          {resumen.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-2 px-4 py-3"
            >
              <div>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-lg font-semibold tracking-tight">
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
                  {item.count}
                </span>
              </Button>
            ))}
          </div>

          <div className="order-1 flex w-full items-center gap-2 sm:order-2 sm:ml-auto sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground sm:left-2.5 sm:size-[15px]"
              />
              <Input
                value={query}
                onChange={(event) => cambiarQuery(event.target.value)}
                placeholder="Buscar clientes"
                aria-label="Buscar cliente"
                className="h-10 rounded-full border-transparent bg-muted/70 pl-10 sm:h-8 sm:rounded-md sm:border-input sm:bg-transparent sm:pl-8"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={recargar}
              disabled={cargando}
              aria-label="Recargar clientes"
              className="h-10 w-10 shrink-0 rounded-full p-0 sm:h-8 sm:w-auto sm:rounded-md sm:px-3"
            >
              <Refresh
                size={15}
                className={cn(cargando && "animate-spin")}
                data-icon="inline-start"
              />
              <span className="hidden sm:inline">Recargar</span>
            </Button>
            <Button
              size="sm"
              onClick={abrirNuevoCliente}
              aria-label="Nuevo cliente"
              className="h-10 w-10 shrink-0 rounded-full p-0 sm:h-8 sm:w-auto sm:rounded-md sm:px-3"
            >
              <UserAdd size={16} data-icon="inline-start" />
              <span className="hidden sm:inline">Nuevo cliente</span>
            </Button>
          </div>
        </div>

        {errorCarga && clientes.length > 0 && (
          <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive sm:mx-2">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <p className="min-w-0 flex-1">
              No se pudo actualizar la lista: {errorCarga}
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
            <CargandoClientes />
          ) : errorCarga && clientes.length === 0 ? (
            <ErrorClientes mensaje={errorCarga} onReintentar={recargar} />
          ) : (
            <>
              <div className="divide-y sm:hidden">
                {mobileRows.map((fila) => {
                  return (
                    <div
                      key={fila.id}
                      className="flex items-start gap-3 px-4 py-3.5"
                    >
                      <FotoCliente id={fila.id} nombre={fila.nombre} disponible={Boolean(fila.fotoRuta)} />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold">
                            {fila.nombre}
                          </p>
                        </div>
                        {fila.facturacion && (
                          <p className="truncate text-[13px] text-muted-foreground">{fila.facturacion.nombre}</p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-medium",
                              tipoStyles[fila.tipo],
                            )}
                          >
                            {fila.tipo}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {fila.facturacion ? `${fila.facturacion.documento} ${fila.facturacion.numero}` : "Datos de facturación pendientes"}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 py-1">
                          <span className="text-[11px] text-muted-foreground">
                            {fila.pedidosCount}{" "}
                            {fila.pedidosCount === 1 ? "pedido" : "pedidos"} ·
                            Total pagado
                          </span>
                          <span className="text-xs font-semibold tabular-nums">
                            {dinero.format(fila.totalPagado)}
                          </span>
                        </div>

                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Última compra: {formatearFecha(fila.ultimaCompra)}
                        </p>

                        <div className="mt-3 flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDetalle(fila)}
                            aria-label={`Ver pedidos de ${fila.nombre}`}
                            className="h-8 flex-1"
                          >
                            <Eye size={14} />
                            Ver pedidos
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {mobileRows.length === 0 && (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {filas.length === 0
                      ? "Aún no hay clientes registrados desde TikTok."
                      : "No se encontraron clientes con esos filtros."}
                  </p>
                )}
              </div>

              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Cliente</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead className="text-right">Pedidos</TableHead>
                      <TableHead className="text-right">
                        Total pagado
                      </TableHead>
                      <TableHead className="hidden lg:table-cell">
                        Última compra
                      </TableHead>
                      <TableHead className="w-10 pr-4">
                        <span className="sr-only">Acciones</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {desktopRows.map((fila) => (
                      <TableRow key={fila.id}>
                        <TableCell className="pl-4">
                          <div className="flex items-center gap-3">
                            <FotoCliente id={fila.id} nombre={fila.nombre} disponible={Boolean(fila.fotoRuta)} />
                            <div className="min-w-0">
                              <p className="font-medium">
                                <span className="block truncate">
                                  {fila.nombre}
                                </span>
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                Cliente #{fila.id}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                              tipoStyles[fila.tipo],
                            )}
                          >
                            {fila.tipo}
                          </span>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {fila.pedidosCount}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {dinero.format(fila.totalPagado)}
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground lg:table-cell">
                          {formatearFecha(fila.ultimaCompra)}
                        </TableCell>
                        <TableCell className="w-10 pr-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Acciones para ${fila.nombre}`}
                              >
                                <MoreH size={16} weight="Filled" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuLabel className="truncate">
                                {fila.nombre}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => setDetalle(fila)}
                              >
                                <Eye size={16} />
                                Ver pedidos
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
                          {filas.length === 0
                            ? "Aún no hay clientes registrados desde TikTok."
                            : "No se encontraron clientes con esos filtros."}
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
          !(errorCarga && clientes.length === 0) &&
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

      {nuevoCliente && <NuevoClienteDialog onCerrar={() => setNuevoCliente(false)} onCreado={(cliente) => {
        setClientes((actuales) => [cliente, ...actuales]);
        setNuevoCliente(false);
        setTab("todos");
        setQuery("");
        resetView();
      }} />}

      <Dialog
        open={detalle !== null}
        onOpenChange={(open) => {
          if (!open) setDetalle(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-3">
              {detalle && (
                <FotoCliente id={detalle.id} nombre={detalle.nombre} disponible={Boolean(detalle.fotoRuta)} size={40} />
              )}
              <div className="min-w-0">
                <DialogTitle className="truncate">
                  {detalle?.nombre}
                </DialogTitle>
                <DialogDescription>
                  Cliente #{detalle?.id} · {detalle?.pedidosCount ?? 0} pedido
                  {detalle?.pedidosCount === 1 ? "" : "s"} · Total pagado{" "}
                  {dinero.format(detalle?.totalPagado ?? 0)}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {detalle && (
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-muted-foreground">Registro</dt><dd>{detalle.origen === "LIVE" ? "TikTok Live" : "Manual"}</dd></div>
              {detalle.telefono && <div><dt className="text-muted-foreground">Teléfono</dt><dd>{detalle.telefono}</dd></div>}
              {detalle.correo && <div className="break-all"><dt className="text-muted-foreground">Correo</dt><dd>{detalle.correo}</dd></div>}
              {Boolean(detalle.codigos?.length) && <div className="col-span-2"><dt className="text-muted-foreground">Códigos</dt>
                <dd>{detalle.codigos?.join(" · ")}</dd></div>}
            </dl>
          )}

          {detalle && (
            <EditorFacturacionCliente key={detalle.id} id={detalle.id} nombre={detalle.nombre}
              onGuardado={(facturacion) => setClientes((actuales) => actuales.map((cliente) =>
                cliente.id === detalle.id ? { ...cliente, facturacion } : cliente))} />
          )}

          {detalle && detalle.pedidosLista.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Este cliente aún no tiene pedidos registrados.
            </p>
          ) : (
            <ul className="-mx-1 divide-y">
              {(detalle?.pedidosLista ?? []).map((pedido) => (
                <li
                  key={pedido.id}
                  className="flex items-center justify-between gap-3 px-1 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{pedido.conjunto}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      #{pedido.numero} · Código {pedido.codigo} · {pedido.fecha}
                    </p>
                  </div>
                  <div className="shrink-0 space-y-1 text-right">
                    <p className="text-sm font-medium tabular-nums">
                      {pedido.regalo ? "Regalo" : dinero.format(pedido.total)}
                    </p>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                        estadoPedidoStyles[pedido.estado],
                      )}
                    >
                      {pedido.estado}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
