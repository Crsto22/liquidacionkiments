"use client";

import Link from "next/link";
import { AnularPedidosDialog, sePuedeAnularPedido } from "@/components/anular-pedidos-dialog";
import { EmitirComprobanteDialog } from "./emitir-comprobante-dialog";

import { useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { FotoCliente } from "@/components/foto-cliente";
import { SelectorPeriodoListado } from "@/components/selector-periodo-listado";
import { AbonosDialog } from "./abonos-dialog";
import { NuevoPedidoDialog } from "./nuevo-pedido-dialog";
import { usePedidos } from "@/lib/pedidos-provider";
import { descargarComprobante } from "@/lib/facturacion-store";
import type { AmbienteFacturacion } from "@/lib/facturacion-types";
import { clienteParaVincular } from "@/lib/seleccion-cobro";
import { ErrorApiPedidos } from "@/lib/pedidos-store";
import type { EstadoPedido, Pedido } from "@/lib/pedidos-types";
import { rangoPeriodoListado, type PeriodoListado } from "@/lib/periodo-listado";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowDown,
  ArrowSwapHorizontal,
  ArrowUp,
  Check,
  Clock,
  Download,
  Eye,
  Export,
  Gift,
  MoneyRecive,
  MoreH,
  Plus,
  Receipt5,
  Search,
  Trash,
  Users,
} from "reicon-react";

const money = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  maximumFractionDigits: 0,
});

const moneyExact = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function fechaPagoCorta(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);

  return new Date(year, month - 1, day, 12).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
  });
}

const panel =
  "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-zinc-900 dark:ring-1 dark:ring-white/10";

const tabs = [
  { id: "todos", label: "Todos" },
  { id: "pendientes", label: "Pendientes" },
  { id: "pagados", label: "Pagados" },
  { id: "anulados", label: "Anulados" },
];

const estadoStyles: Record<EstadoPedido, { pill: string; dot: string }> = {
  Pendiente: {
    pill: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  Pagado: {
    pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  Anulado: {
    pill: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
    dot: "bg-rose-500",
  },
};

const PAGE_SIZE = 8;
const MOBILE_PAGE_SIZE = 5;

function ClientePedido({ pedido }: { pedido: Pedido }) {
  if (!pedido.cliente && !pedido.clienteId) return null;
  const nombre = pedido.cliente ?? "Cliente de TikTok";
  return (
    <span className="flex min-w-0 items-center gap-2">
      <FotoCliente
        id={pedido.clienteId}
        nombre={nombre}
        disponible={pedido.clienteTieneFoto}
        size={24}
        className="bg-muted text-[9px] text-foreground dark:bg-muted"
      />
      <span className="truncate">{nombre}</span>
    </span>
  );
}

function SaldoParcialPedido({ pedido, saldos }: { pedido: Pedido; saldos: ReadonlyMap<string, number> }) {
  if (pedido.estado !== "Pendiente" || !pedido.grupoCobroId) return null;
  const saldo = saldos.get(pedido.grupoCobroId);
  if (saldo === undefined) return null;

  return (
    <span className="block text-xs font-medium tabular-nums text-amber-700 dark:text-amber-400">
      Saldo del cobro {moneyExact.format(saldo / 100)}
    </span>
  );
}

function etiquetaCobro(pedido: Pedido) {
  return pedido.regalo && !pedido.grupoCobroId ? "Confirmar regalo" : "Registrar pago";
}

function AccionDetallePedido({ pedido }: { pedido: Pedido }) {
  return (
    <DropdownMenuItem asChild>
      <Link href={`/dashboard/pedidos/${pedido.id}`}><Eye size={16} /> Ver detalle</Link>
    </DropdownMenuItem>
  );
}

export default function PedidosPage({ ambiente }: { ambiente: AmbienteFacturacion }) {
  const { pedidos, cobros, cargando, error, recargar, cerrarPedido } = usePedidos();

  const [tab, setTab] = useState("todos");
  const [periodo, setPeriodo] = useState<PeriodoListado>("hoy");
  const [query, setQuery] = useState("");
  const [asc, setAsc] = useState(false);
  const [page, setPage] = useState(0);
  const [visibles, setVisibles] = useState(MOBILE_PAGE_SIZE);
  const [selected, setSelected] = useState<string[]>([]);
  const [emision, setEmision] = useState<{ pedidos: Pedido[] }>();
  const [nuevoPedidoAbierto, setNuevoPedidoAbierto] = useState(false);
  const [dialogoCobro, setDialogoCobro] = useState<{ grupoId?: string; seleccion: Pedido[]; iniciarPago?: boolean }>();
  const [regaloPedido, setRegaloPedido] = useState<Pedido | null>(null);
  const [pedidosPorAnular, setPedidosPorAnular] = useState<Pedido[]>([]);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);

  const { desde, hasta } = rangoPeriodoListado(periodo);
  const pedidosDelPeriodo = pedidos.filter(
    (pedido) => pedido.fechaISO >= desde && pedido.fechaISO <= hasta,
  );
  const pendientes = pedidosDelPeriodo.filter(
    (pedido) => pedido.estado === "Pendiente",
  );
  const gruposPendientes = new Set(pendientes.map((pedido) => pedido.grupoCobroId));
  const saldosParciales = new Map(cobros
    .filter((cobro) => cobro.recibido > 0 && cobro.porCobrar > 0)
    .map((cobro) => [cobro.id, cobro.porCobrar]));
  const porCobrar = pendientes.reduce((suma, pedido) =>
    suma + (pedido.grupoCobroId ? 0 : Math.round(pedido.total * 100)), 0) +
    cobros.reduce((suma, cobro) => suma + (gruposPendientes.has(cobro.id) ? cobro.porCobrar : 0), 0);
  const codigos = new Set(pedidosDelPeriodo.map((pedido) => pedido.codigo)).size;

  const resumen = [
    {
      label: "Pedidos totales",
      value: pedidosDelPeriodo.length.toString(),
      icon: <Receipt5 size={16} />,
    },
    {
      label: "Por cobrar",
      value: moneyExact.format(porCobrar / 100),
      icon: <MoneyRecive size={16} />,
    },
    {
      label: "Pendientes",
      value: pendientes.length.toString(),
      icon: <Clock size={16} />,
    },
    {
      label: "Códigos",
      value: codigos.toString(),
      icon: <Users size={16} />,
    },
  ];

  const filtered = pedidosDelPeriodo
    .filter((pedido) => {
      if (tab === "pendientes") return pedido.estado === "Pendiente";
      if (tab === "pagados") return pedido.estado === "Pagado";
      if (tab === "anulados") return pedido.estado === "Anulado";
      return true;
    })
    .filter((pedido) => {
      const texto =
        `${pedido.codigo} ${pedido.conjunto} ${pedido.color} ${pedido.live ?? ""} ${pedido.cliente ?? ""}`.toLowerCase();
      return texto.includes(query.trim().toLowerCase());
    })
    .sort((a, b) =>
      asc
        ? a.fechaISO.localeCompare(b.fechaISO)
        : b.fechaISO.localeCompare(a.fechaISO),
    );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * PAGE_SIZE;
  const desktopRows = filtered.slice(start, start + PAGE_SIZE);
  const mobileRows = filtered.slice(0, visibles);
  const hasMoreMobile = visibles < filtered.length;
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const elemento = sentinelRef.current;

    if (!elemento || !hasMoreMobile) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibles((prev) =>
            Math.min(prev + MOBILE_PAGE_SIZE, filtered.length),
          );
        }
      },
      { rootMargin: "0px" },
    );

    observer.observe(elemento);
    return () => observer.disconnect();
  }, [hasMoreMobile, filtered.length, visibles]);

  const esEmitible = (pedido: Pedido) => pedido.estado === "Pagado" && !pedido.regalo &&
    (!pedido.comprobanteId || pedido.comprobanteDadoDeBaja);
  const seleccionable = (pedido: Pedido) => sePuedeAnularPedido(pedido) || esEmitible(pedido);
  const pageIds = desktopRows.filter(seleccionable).map((pedido) => pedido.id);
  const seleccionados = pedidosDelPeriodo.filter((pedido) => selected.includes(pedido.id) && seleccionable(pedido));
  const puedePagar = seleccionados.every((pedido) => pedido.estado === "Pendiente");
  const puedeEmitir = seleccionados.every(esEmitible);
  const puedeAnular = seleccionados.every(sePuedeAnularPedido);
  const seleccionadosEnPagina = pageIds.filter((id) => selected.includes(id)).length;
  const seleccionPagina = seleccionadosEnPagina === 0 ? false
    : seleccionadosEnPagina === pageIds.length ? true : "indeterminate";

  function seleccionarPedido(id: string, checked: boolean) {
    setSelected((prev) => checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id));
  }

  function abrirEmision(seleccion: Pedido[]) {
    if (new Set(seleccion.flatMap((pedido) => pedido.clienteId ? [pedido.clienteId] : [])).size > 1) {
      toast.error("Emite por separado los pedidos de clientes distintos.");
      return;
    }
    setEmision({ pedidos: seleccion });
  }

  function accionesComprobante(pedido: Pedido) {
    const id = pedido.comprobanteId;
    if (id) {
      return (
        <>
          {pedido.comprobanteDadoDeBaja && esEmitible(pedido) && (
            <DropdownMenuItem disabled={guardando} onSelect={() => abrirEmision([pedido])}>
              <Receipt5 size={16} />
              Emitir reemplazo
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => {
            void descargarComprobante(id, "pdf").catch((error: Error) => toast.error(error.message));
          }}>
            <Download size={16} />
            Descargar PDF
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => {
            void descargarComprobante(id, "ticket").catch((error: Error) => toast.error(error.message));
          }}>
            <Download size={16} />
            Descargar ticket
          </DropdownMenuItem>
        </>
      );
    }
    if (!esEmitible(pedido)) return null;

    return (
      <DropdownMenuItem disabled={guardando} onSelect={() => abrirEmision([pedido])}>
        <Receipt5 size={16} />
        Emitir comprobante
      </DropdownMenuItem>
    );
  }

  function toggleAll(checked: boolean) {
    setSelected((prev) =>
      checked
        ? [...new Set([...prev, ...pageIds])]
        : prev.filter((id) => !pageIds.includes(id)),
    );
  }

  function resetView() {
    setPage(0);
    setVisibles(MOBILE_PAGE_SIZE);
    setSelected([]);
  }

  function abrirPago(seleccion: Pedido[]) {
    const grupoId = seleccion[0]?.grupoCobroId;
    if (grupoId && seleccion.every((pedido) => pedido.grupoCobroId === grupoId)) {
      setDialogoCobro({ grupoId, seleccion: [], iniciarPago: seleccion[0].estado === "Pendiente" });
      return;
    }
    if (seleccion.some((pedido) => pedido.grupoCobroId)) {
      toast.error("Selecciona pedidos de un solo grupo o abre el grupo para agregar prendas.");
      return;
    }
    const clienteId = seleccion[0]?.clienteId;
    const mismaFicha = clienteId && seleccion.every((pedido) => pedido.clienteId === clienteId);
    if (seleccion.length > 1 && !mismaFicha && !clienteParaVincular(seleccion)) {
      toast.error("Revisa los clientes seleccionados", {
        description: "Elige prendas de la misma ficha. Para vincular una prenda sin cliente, selecciona también una prenda del mismo código que ya tenga cliente.",
      });
      return;
    }
    if (!seleccion.some((pedido) => !pedido.regalo)) {
      toast.error("Confirma los regalos directamente desde Pedidos.");
      return;
    }
    setDialogoCobro({ seleccion });
  }

  function abrirCobroPedido(pedido: Pedido) {
    if (pedido.regalo && !pedido.grupoCobroId) {
      setRegaloPedido(pedido);
      return;
    }
    abrirPago([pedido]);
  }

  async function confirmarRegalo() {
    if (!regaloPedido || enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    try {
      const actualizado = await cerrarPedido(regaloPedido.id, "pago");
      toast.success("Pedido " + actualizado.codigo + " confirmado como regalo");
      setRegaloPedido(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo confirmar el regalo.");
      if (error instanceof ErrorApiPedidos && error.status === 409) setRegaloPedido(null);
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      {error && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 p-3 text-sm">
          {error}<Button variant="outline" onClick={() => void recargar()}>Reintentar</Button>
        </div>
      )}
      <Card className={cn(panel, "gap-0 py-0")}>
        <div className="flex snap-x snap-mandatory divide-x divide-border/60 overflow-x-auto [scrollbar-width:none] sm:grid sm:grid-cols-5 sm:snap-none sm:overflow-visible [&::-webkit-scrollbar]:hidden">
          <SelectorPeriodoListado
            periodo={periodo}
            onChange={(valor) => {
              setPeriodo(valor);
              resetView();
            }}
            className="min-w-36 shrink-0 snap-start sm:min-w-0 sm:px-2 lg:px-4"
          />
          {resumen.map((item) => (
            <div
              key={item.label}
              className="flex min-w-[132px] shrink-0 snap-start items-start justify-between gap-2 px-4 py-3 sm:min-w-0"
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
                onClick={() => {
                  setTab(item.id);
                  resetView();
                }}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3 text-[13px] text-muted-foreground",
                  tab === item.id &&
                    "bg-zinc-200/80 text-zinc-900 hover:bg-zinc-200/80 dark:bg-white/10 dark:text-white",
                )}
              >
                {item.label}
              </Button>
            ))}

          </div>

          <div className="order-1 flex w-full items-center gap-2 sm:order-2 sm:ml-auto sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-60 sm:flex-none">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground sm:left-2.5 sm:size-[15px]"
              />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  resetView();
                }}
                placeholder="Buscar código"
                aria-label="Buscar código"
                className="h-10 rounded-full border-transparent bg-muted/70 pl-10 sm:h-8 sm:rounded-md sm:border-input sm:bg-transparent sm:pl-8"
              />
            </div>

            <Button
              variant="outline"
              size="icon"
              className="size-10 shrink-0 rounded-full bg-muted/40 sm:hidden"
              onClick={() => setAsc((value) => !value)}
              aria-label="Cambiar orden por fecha"
              title="Cambiar orden por fecha"
            >
              <ArrowSwapHorizontal size={16} />
            </Button>

            <Button size="sm" type="button" className="shrink-0" onClick={() => setNuevoPedidoAbierto(true)}>
              <Plus size={16} /> Nuevo pedido
            </Button>
            <Button variant="outline" size="sm" className="hidden sm:inline-flex">
              <Export size={14} data-icon="inline-start" />
              Exportar
            </Button>
          </div>
        </div>

        {seleccionados.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/50 px-4 py-1.5">
            <span className="text-xs font-medium" aria-live="polite">
              {seleccionados.length} seleccionado{seleccionados.length === 1 ? "" : "s"}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {puedeEmitir && (
                <Button size="sm" disabled={guardando} onClick={() => abrirEmision(seleccionados)}>
                  {seleccionados.some((pedido) => pedido.comprobanteDadoDeBaja) ? "Emitir reemplazo" : "Emitir comprobante"}
                </Button>
              )}
              {puedePagar && <Button size="sm" variant="outline" disabled={guardando} onClick={() => abrirPago(seleccionados)}>
                <MoneyRecive size={14} />
                Registrar pago
              </Button>}
              {puedeAnular && <Button
                variant="destructive"
                size="sm"
                disabled={guardando}
                onClick={() => setPedidosPorAnular(seleccionados)}
              >
                <Trash size={14} />
                Anular seleccionados
              </Button>}
              <Button variant="ghost" size="sm" disabled={guardando} onClick={() => setSelected([])}>
                Limpiar
              </Button>
            </div>
          </div>
        )}


        <CardContent className="px-0">
          <div className="divide-y sm:hidden">
            {mobileRows.map((pedido) => {
              const estilo = estadoStyles[pedido.estado];

              return (
                <div key={pedido.id} className="px-4 py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {seleccionable(pedido) && (
                        <Checkbox
                          checked={selected.includes(pedido.id)}
                          disabled={guardando}
                          onCheckedChange={(checked) => seleccionarPedido(pedido.id, checked === true)}
                          aria-label={"Seleccionar pedido " + pedido.codigo + " (#" + pedido.numero + ")"}
                        />
                      )}
                      <p className="font-mono text-[17px] font-semibold tracking-widest">{pedido.codigo}</p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums">
                      {pedido.regalo
                        ? "Regalo"
                        : moneyExact.format(pedido.total)}
                    </p>
                  </div>

                  <div className="mt-0.5 flex items-center gap-2 text-[13px]">
                    <div className="min-w-0 font-medium">
                      {pedido.cliente || pedido.clienteId ? (
                        <ClientePedido pedido={pedido} />
                      ) : (
                        <span className="font-normal text-muted-foreground">
                          Sin cliente
                        </span>
                      )}
                    </div>
                    <p className="shrink-0 text-muted-foreground">1 artículo · {pedido.fecha}</p>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-medium",
                        estilo.pill,
                      )}
                    >
                      {pedido.estado}
                    </span>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-white/[0.07] dark:text-zinc-300">
                      {pedido.regalo
                        ? "Regalo"
                        : (pedido.grupoCobroId ? "Cobro agrupado" : pedido.pago?.metodo ?? "Sin método")}
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`Acciones para el pedido ${pedido.codigo}`}>
                          <MoreH size={16} weight="Filled" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <AccionDetallePedido pedido={pedido} />
                        {accionesComprobante(pedido)}
                        {sePuedeAnularPedido(pedido) && (
                          <DropdownMenuItem variant="destructive" onSelect={() => setPedidosPorAnular([pedido])}>
                            <Trash size={16} /> Anular pedido
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <SaldoParcialPedido pedido={pedido} saldos={saldosParciales} />

                  {pedido.estado === "Pendiente" && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => abrirCobroPedido(pedido)}>
                        {etiquetaCobro(pedido)}
                      </Button>
                    </div>
                  )}
                  <p className="mt-1.5 truncate text-[13px] text-muted-foreground">
                    {pedido.live ? `Delivery · @${pedido.live}` : "Delivery"}
                  </p>
                </div>
              );
            })}

            {cargando && <Skeleton className="m-4 h-20" />}
            {!cargando && !error && mobileRows.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No se encontraron pedidos con esos filtros.
              </p>
            )}
          </div>

          <div className="hidden sm:block">
            <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 pl-4">
                  <Checkbox
                    checked={seleccionPagina}
                    disabled={guardando || pageIds.length === 0}
                    onCheckedChange={(checked) => toggleAll(checked === true)}
                    aria-label="Seleccionar los pendientes de esta página"
                  />
                </TableHead>
                <TableHead>Código</TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => setAsc((value) => !value)}
                    className="flex items-center gap-1 transition-colors hover:text-foreground"
                  >
                    Fecha
                    {asc ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                  </button>
                </TableHead>
                <TableHead className="hidden md:table-cell">Live</TableHead>
                <TableHead className="hidden lg:table-cell">
                  Nombre en TikTok
                </TableHead>
                <TableHead>Conjunto</TableHead>
                <TableHead className="hidden md:table-cell">Color</TableHead>
                <TableHead>Talla</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-10 pr-4">
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {desktopRows.map((pedido) => {
                const estado = estadoStyles[pedido.estado];

                return (
                  <TableRow
                    key={pedido.id}
                    data-state={
                      seleccionable(pedido) && selected.includes(pedido.id) ? "selected" : undefined
                    }
                  >
                    <TableCell className="pl-4">
                      <Checkbox
                        checked={seleccionable(pedido) && selected.includes(pedido.id)}
                        disabled={guardando || !seleccionable(pedido)}
                        onCheckedChange={(checked) => seleccionarPedido(pedido.id, checked === true)}
                        aria-label={"Seleccionar pedido " + pedido.codigo + " (#" + pedido.numero + ")"}
                      />
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium tracking-widest">
                      {pedido.codigo}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {pedido.fecha}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {pedido.live ? `@${pedido.live}` : "—"}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {pedido.cliente || pedido.clienteId ? (
                        <div className="max-w-40 text-xs"><ClientePedido pedido={pedido} /></div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">
                      {pedido.conjunto}
                      {pedido.live && (
                        <p className="text-[11px] font-normal text-muted-foreground md:hidden">
                          @{pedido.live}
                        </p>
                      )}
                      {(pedido.cliente || pedido.clienteId) && (
                        <div className="mt-1 max-w-40 text-[11px] font-normal text-muted-foreground lg:hidden">
                          <ClientePedido pedido={pedido} />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {pedido.color}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {pedido.talla}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {pedido.regalo ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <Gift size={12} weight="Filled" />
                          Regalo
                        </span>
                      ) : (
                        money.format(pedido.total)
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        {pedido.estado === "Pendiente" ? (
                          <button
                            type="button"
                            onClick={() => abrirCobroPedido(pedido)}
                            title={etiquetaCobro(pedido)}
                            aria-label={`${etiquetaCobro(pedido)} para el pedido ${pedido.codigo}`}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap transition hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
                              estado.pill,
                            )}
                          >
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                estado.dot,
                              )}
                            />
                            {pedido.estado}
                          </button>
                        ) : (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                              estado.pill,
                            )}
                          >
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                estado.dot,
                              )}
                            />
                            {pedido.estado}
                          </span>
                        )}

                        <SaldoParcialPedido pedido={pedido} saldos={saldosParciales} />

                        {pedido.estado === "Pagado" && pedido.pago && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
                            title={`Operación ${pedido.pago.codigoOperacion}`}
                          >
                            {pedido.pago.metodo} ·{" "}
                            {fechaPagoCorta(pedido.pago.fechaOperacion)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Acciones para el pedido ${pedido.codigo}`}
                          >
                            <MoreH size={16} weight="Filled" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuLabel>
                            Código {pedido.codigo}
                          </DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {pedido.estado === "Pendiente" && (
                            <DropdownMenuItem onSelect={() => abrirCobroPedido(pedido)}>
                              <MoneyRecive size={16} />
                              {etiquetaCobro(pedido)}
                            </DropdownMenuItem>
                          )}
                          <AccionDetallePedido pedido={pedido} />
                          {accionesComprobante(pedido)}
                          {sePuedeAnularPedido(pedido) && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => setPedidosPorAnular([pedido])}>
                                <Trash size={16} />
                                Anular pedido
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}

              {cargando && (
                <TableRow><TableCell colSpan={11}><Skeleton className="my-2 h-10" /></TableCell></TableRow>
              )}
              {!cargando && !error && desktopRows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={11}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    No se encontraron pedidos con esos filtros.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          </div>

          <div ref={sentinelRef} className="h-px w-full" aria-hidden="true" />
        </CardContent>

        {(pageCount > 1 || hasMoreMobile) && (
          <CardFooter
            className={cn(
              "flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
              pageCount > 1 ? "border-t" : "border-t-0 sm:hidden",
            )}
          >
            {pageCount > 1 && (
              <p className="text-xs text-muted-foreground">
                <span className="sm:hidden">
                  Mostrando {mobileRows.length} de {filtered.length}
                </span>
                <span className="hidden sm:inline">
                  Mostrando {filtered.length === 0 ? 0 : start + 1}–
                  {Math.min(start + PAGE_SIZE, filtered.length)} de{" "}
                  {filtered.length}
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
                      Math.min(value + MOBILE_PAGE_SIZE, filtered.length),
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

      {nuevoPedidoAbierto && (
        <NuevoPedidoDialog
          onCerrar={() => setNuevoPedidoAbierto(false)}
          onRegistrado={() => {
            setNuevoPedidoAbierto(false);
            setTab("pendientes");
            setQuery("");
            setAsc(false);
            resetView();
          }}
        />
      )}

      {emision && (
        <EmitirComprobanteDialog {...emision} ambiente={ambiente} onCerrar={() => setEmision(undefined)} onEmitido={() => {
          const emitidos = new Set(emision.pedidos.map((pedido) => pedido.id));
          setSelected((actuales) => actuales.filter((id) => !emitidos.has(id)));
          void recargar();
        }} />
      )}
      {dialogoCobro && (
        <AbonosDialog {...dialogoCobro} pedidos={pedidos} onClose={() => setDialogoCobro(undefined)} onGuardado={() => {
          setSelected([]);
          void recargar();
        }} />
      )}

      <AnularPedidosDialog pedidos={pedidosPorAnular} onCerrar={() => setPedidosPorAnular([])}
        onFinalizado={(retirar) => setSelected((prev) => prev.filter((id) => !retirar.has(id)))} />

      <Dialog
        open={regaloPedido !== null}
        onOpenChange={(open) => {
          if (!open && !guardando) setRegaloPedido(null);
        }}
      >
        <DialogContent className="sm:max-w-md" showCloseButton={!guardando}>
          <DialogHeader>
            <DialogTitle>Confirmar regalo</DialogTitle>
            <DialogDescription>
              Pedido {regaloPedido?.codigo}
              {regaloPedido?.cliente && " · " + regaloPedido.cliente}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={guardando} onClick={() => setRegaloPedido(null)}>
              Cancelar
            </Button>
            <Button disabled={guardando} onClick={() => void confirmarRegalo()}>
              <Check size={16} />
              {guardando ? "Guardando…" : "Confirmar regalo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
