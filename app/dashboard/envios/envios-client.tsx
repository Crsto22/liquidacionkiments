"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { ErrorApiPedidos } from "@/lib/pedidos-store";
import { usePedidos } from "@/lib/pedidos-provider";
import type { Pedido } from "@/lib/pedidos-types";
import { useAuth } from "@/lib/auth/auth-context";
import { useEnvios } from "@/lib/envios-store";
import { HistorialEnvioDialog } from "./historial-envio-dialog";
import { hoyEnvios, puedeReprogramarEnvios, type Envio, type EstadoEnvio } from "@/lib/envios-types";
import {
  Calendar,
  CalendarTick,
  Check,
  ChevronDown,
  Export,
  MoreH,
  Receipt5,
  Search,
  Truck,
  TruckTick,
  TruckTime,
  X,
} from "reicon-react";

const money = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  maximumFractionDigits: 0,
});

const panel =
  "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-zinc-900 dark:ring-1 dark:ring-white/10";

const PAGE_SIZE = 8;
const MOBILE_PAGE_SIZE = 5;

const estadoStyles: Record<EstadoEnvio, { pill: string; dot: string }> = {
  "Por programar": {
    pill: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  Programado: {
    pill: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
    dot: "bg-blue-500",
  },
  "En camino": {
    pill: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
    dot: "bg-violet-500",
  },
  Entregado: {
    pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
};

type Fila = {
  pedido: Pedido;
  envio?: Envio;
};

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

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

function parseISO(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function sumarDiasISO(fecha: string, dias: number) {
  const dia = new Date(fecha + "T00:00:00Z");
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

function fechaCorta(iso: string) {
  const fecha = parseISO(iso);
  return `${String(fecha.getDate()).padStart(2, "0")} ${MESES[fecha.getMonth()]}`;
}

function fechaLarga(iso: string) {
  const fecha = parseISO(iso);
  return `${DIAS[fecha.getDay()]}, ${String(fecha.getDate()).padStart(2, "0")} ${MESES[fecha.getMonth()]}`;
}

function etiquetaDia(iso: string, hoy: string) {
  const base = parseISO(hoy);
  const objetivo = parseISO(iso);
  const dias = Math.round(
    (objetivo.getTime() - base.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (dias === 0) return "Hoy";
  if (dias === 1) return "Mañana";
  if (dias === -1) return "Ayer";
  if (dias < 0) return `Hace ${Math.abs(dias)} días`;
  return `En ${dias} días`;
}

function ProgramadorEnvio({ envio }: { envio: Envio }) {
  return (
    <p className="mt-1 break-words text-xs text-muted-foreground">
      {envio.programadoPor ? <>Programó <span className="font-medium text-foreground">{envio.programadoPor}</span></> : "Sin registro de quién programó"}
    </p>
  );
}

function estadoDe(fila: Fila): EstadoEnvio {
  return fila.envio?.estado ?? "Por programar";
}

function suscribirHoy() {
  return () => {};
}

function hoyActual() {
  return hoyEnvios();
}

function hoyServidor() {
  return "";
}

export default function EnviosPage() {
  const { user } = useAuth();
  const puedeReprogramar = puedeReprogramarEnvios(user?.rol);
  const { pedidos, error, recargar } = usePedidos();
  const { envios, errorEnvios, cargandoEnvios, recargarEnvios, guardarEnvio } = useEnvios();

  const [tab, setTab] = useState("todos");
  const [query, setQuery] = useState("");
  const [fechaFiltro, setFechaFiltro] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [visibles, setVisibles] = useState(MOBILE_PAGE_SIZE);
  const [selected, setSelected] = useState<string[]>([]);

  const hoy = useSyncExternalStore(suscribirHoy, hoyActual, hoyServidor);

  const [programarIds, setProgramarIds] = useState<string[]>([]);
  const [historialPedido, setHistorialPedido] = useState<Pedido>();
  const [fechaEnvio, setFechaEnvio] = useState("");
  const [nota, setNota] = useState("");
  const [errorFecha, setErrorFecha] = useState<string>();
  const [verificando, setVerificando] = useState(false);
  const cambiandoEnvio = useRef(false);

  const enviosPorPedido = new Map(envios.map((envio) => [envio.pedidoId, envio]));
  const filas: Fila[] = pedidos
    .map((pedido) => ({ pedido, envio: enviosPorPedido.get(pedido.id) }))
    .filter(({ pedido, envio }) => pedido.estado === "Pagado" ||
      envio?.estado === "En camino" || envio?.estado === "Entregado");

  const totalPagado = filas.reduce((sum, fila) => sum + (fila.pedido.estado === "Pagado" ? fila.pedido.total : 0), 0);
  const porProgramar = filas.filter(
    (fila) => estadoDe(fila) === "Por programar",
  ).length;
  const programados = filas.filter(
    (fila) => estadoDe(fila) === "Programado",
  ).length;
  const enCamino = filas.filter(
    (fila) => estadoDe(fila) === "En camino",
  ).length;
  const entregados = filas.filter(
    (fila) => estadoDe(fila) === "Entregado",
  ).length;

  const proximo = filas
    .filter(
      (fila) =>
        fila.envio?.fechaEnvio &&
        fila.envio.fechaEnvio >= hoy &&
        fila.envio.estado !== "Entregado",
    )
    .map((fila) => fila.envio?.fechaEnvio as string)
    .sort()[0];

  const resumen = [
    {
      label: "Ventas pagadas",
      value: money.format(totalPagado),
      icon: <Receipt5 size={16} />,
    },
    {
      label: "Por programar",
      value: porProgramar.toString(),
      icon: <TruckTime size={16} />,
    },
    {
      label: "Programados",
      value: programados.toString(),
      icon: <CalendarTick size={16} />,
    },
    {
      label: "Próximo despacho",
      value: proximo ? fechaCorta(proximo) : "—",
      icon: <Truck size={16} />,
    },
  ];

  const agendaMap = new Map<string, number>();

  for (const fila of filas) {
    const fecha = fila.envio?.fechaEnvio;

    if (!fecha || fila.envio?.estado === "Entregado" || fecha < hoy) continue;
    agendaMap.set(fecha, (agendaMap.get(fecha) ?? 0) + 1);
  }

  const agenda = [...agendaMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 6);

  const tabs = [
    { id: "todos", label: "Todos", count: filas.length },
    { id: "por-programar", label: "Por programar", count: porProgramar },
    { id: "programados", label: "Programados", count: programados },
    { id: "en-camino", label: "En camino", count: enCamino },
    { id: "entregados", label: "Entregados", count: entregados },
  ];

  const filtradas = filas
    .filter((fila) => {
      if (tab === "por-programar") return estadoDe(fila) === "Por programar";
      if (tab === "programados") return estadoDe(fila) === "Programado";
      if (tab === "en-camino") return estadoDe(fila) === "En camino";
      if (tab === "entregados") return estadoDe(fila) === "Entregado";
      return true;
    })
    .filter(
      (fila) =>
        !fechaFiltro || fila.envio?.fechaEnvio === fechaFiltro,
    )
    .filter((fila) => {
      const texto =
        `${fila.pedido.numero} ${fila.pedido.codigo} ${fila.pedido.conjunto} ${fila.pedido.color} ${fila.pedido.cliente ?? ""} ${fila.pedido.live ?? ""} ${fila.envio?.nota ?? ""}`.toLowerCase();
      return texto.includes(query.trim().toLowerCase());
    })
    .sort((a, b) => {
      const fa = a.envio?.fechaEnvio ?? "9999-12-31";
      const fb = b.envio?.fechaEnvio ?? "9999-12-31";

      if (fa !== fb) return fa.localeCompare(fb);
      return b.pedido.numero.localeCompare(a.pedido.numero);
    });

  const pageCount = Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * PAGE_SIZE;
  const desktopRows = filtradas.slice(start, start + PAGE_SIZE);
  const mobileRows = filtradas.slice(0, visibles);
  const hasMoreMobile = visibles < filtradas.length;
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const elemento = sentinelRef.current;

    if (!elemento || !hasMoreMobile) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibles((prev) =>
            Math.min(prev + MOBILE_PAGE_SIZE, filtradas.length),
          );
        }
      },
      { rootMargin: "0px" },
    );

    observer.observe(elemento);
    return () => observer.disconnect();
  }, [hasMoreMobile, filtradas.length, visibles]);

  const programables = new Set(filas
    .filter((fila) => !cargandoEnvios && fila.pedido.estado === "Pagado" && (puedeReprogramar || !fila.envio))
    .map((fila) => fila.pedido.id));
  const pageIds = desktopRows.map((fila) => fila.pedido.id).filter((id) => programables.has(id));
  const seleccionados = selected.filter((id) => programables.has(id));
  const allSelected =
    pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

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

  function abrirProgramacion(ids: string[]) {
    if (cambiandoEnvio.current || !ids.length || !ids.every((id) => programables.has(id))) return;
    const primero = filas.find((fila) => fila.pedido.id === ids[0]);

    setProgramarIds(ids);
    setFechaEnvio(primero?.envio?.fechaEnvio ?? sumarDiasISO(hoyEnvios(), 1));
    setNota(primero?.envio?.nota ?? "");
    setErrorFecha(undefined);
  }

  function cerrarProgramacion() {
    if (cambiandoEnvio.current) return;
    setProgramarIds([]);
    setErrorFecha(undefined);
  }

  function actualizarTrasConflicto(error: unknown) {
    if (error instanceof ErrorApiPedidos && [403, 409].includes(error.status)) {
      void recargar();
      void recargarEnvios();
    }
  }

  async function confirmarProgramacion() {
    if (cambiandoEnvio.current) return;
    if (!fechaEnvio || fechaEnvio < hoyEnvios()) {
      setErrorFecha("Selecciona una fecha de envío desde hoy.");
      return;
    }
    cambiandoEnvio.current = true;
    setVerificando(true);
    setErrorFecha(undefined);
    try {
      await guardarEnvio({ accion: "programar", pedidos: programarIds, fechaEnvio, nota });
      toast.success(programarIds.length === 1 ? "Envío programado" : "Envíos programados", { description: fechaLarga(fechaEnvio) });
      setSelected((prev) => prev.filter((id) => !programarIds.includes(id)));
      setProgramarIds([]);
    } catch (error) {
      actualizarTrasConflicto(error);
      setErrorFecha(error instanceof Error ? error.message : "No se pudo guardar la programación.");
    } finally {
      cambiandoEnvio.current = false;
      setVerificando(false);
    }
  }

  async function cambiarEstado(fila: Fila, estado: "En camino" | "Entregado") {
    if (cambiandoEnvio.current) return;
    cambiandoEnvio.current = true;
    setVerificando(true);
    try {
      await guardarEnvio({ accion: "estado", pedidoId: fila.pedido.id, estado });
      toast.success("Pedido #" + fila.pedido.numero + " marcado como " + estado.toLowerCase());
    } catch (error) {
      actualizarTrasConflicto(error);
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar el envío.");
    } finally {
      cambiandoEnvio.current = false;
      setVerificando(false);
    }
  }

  async function anularProgramacion(fila: Fila) {
    if (!puedeReprogramar || cambiandoEnvio.current || !fila.envio || fila.envio.estado === "Por programar") return;
    cambiandoEnvio.current = true;
    setVerificando(true);
    try {
      await guardarEnvio({ accion: "quitar", pedidoId: fila.pedido.id, estado: fila.envio.estado });
      toast.success("Programación del pedido #" + fila.pedido.numero + " eliminada");
    } catch (error) {
      actualizarTrasConflicto(error);
      toast.error(error instanceof Error ? error.message : "No se pudo quitar la programación.");
    } finally {
      cambiandoEnvio.current = false;
      setVerificando(false);
    }
  }

  function exportar() {
    const encabezados = [
      "Pedido",
      "Fecha de pago",
      "Cliente",
      "Conjunto",
      "Color",
      "Talla",
      "Total",
      "Fecha de envío",
      "Estado de envío",
    ];

    const lineas = filtradas.map((fila) => [
      fila.pedido.numero,
      fila.pedido.fecha,
      fila.pedido.cliente ?? "",
      fila.pedido.conjunto,
      fila.pedido.color,
      fila.pedido.talla,
      fila.pedido.total,
      fila.envio?.fechaEnvio ?? "",
      estadoDe(fila),
    ]);

    const csv = [encabezados, ...lineas]
      .map((fila) =>
        fila.map((celda) => `"${String(celda).replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");

    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");

    enlace.href = url;
    enlace.download = `envios-kiments-${hoy || hoyEnvios()}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);

    toast.success("Reporte de envíos exportado", {
      description: `${filtradas.length} pedido${filtradas.length === 1 ? "" : "s"} · CSV`,
    });
  }

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      {(error || errorEnvios) && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 p-3 text-sm">
          {error ?? errorEnvios}
          <Button variant="outline" onClick={() => { void recargar(); void recargarEnvios(); }}>Reintentar</Button>
        </div>
      )}
      {cargandoEnvios && <p role="status" className="text-sm text-muted-foreground">Cargando envíos…</p>}
      <Card className={cn(panel, "gap-0 py-0")}>
        <div className="grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-2 px-4 py-3 text-sm font-medium">
            <Calendar size={16} />
            Ventas pagadas
            <ChevronDown size={14} className="text-muted-foreground" />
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

      {agenda.length > 0 && (
        <Card className={cn(panel, "gap-0 py-0")}>
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Truck size={16} />
              Agenda de despachos
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {agenda.map(([fecha, cantidad]) => {
                const activo = fechaFiltro === fecha;

                return (
                  <button
                    key={fecha}
                    type="button"
                    onClick={() => {
                      setFechaFiltro(activo ? null : fecha);
                      setTab("todos");
                      resetView();
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      activo
                        ? "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400"
                        : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {fechaLarga(fecha)}
                    <span className="text-[11px] opacity-70">
                      · {cantidad} pedido{cantidad === 1 ? "" : "s"}
                    </span>
                    {activo && <X size={12} />}
                  </button>
                );
              })}
            </div>
            <p className="ml-auto text-xs text-muted-foreground">
              {fechaFiltro
                ? `Filtrando por ${fechaLarga(fechaFiltro)}`
                : "Selecciona un día para filtrar"}
            </p>
          </div>
        </Card>
      )}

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
                  fechaFiltro && "opacity-70",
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
              size="sm"
              onClick={exportar}
              className="hidden sm:inline-flex"
            >
              <Export size={14} data-icon="inline-start" />
              Exportar
            </Button>
          </div>
        </div>

        {seleccionados.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/50 px-4 py-1.5">
            <span className="text-xs font-medium">
              {seleccionados.length} seleccionado
              {seleccionados.length === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={cargandoEnvios || verificando}
                onClick={() => abrirProgramacion(seleccionados)}
              >
                <CalendarTick size={14} data-icon="inline-start" />
                Programar envío
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelected([])}
              >
                Limpiar
              </Button>
            </div>
          </div>
        )}

        <CardContent className="px-0">
          <div className="divide-y sm:hidden">
            {mobileRows.map((fila) => {
              const estado = estadoDe(fila);
              const estilo = estadoStyles[estado];
              const envio = fila.envio;
              const puedeProgramar = programables.has(fila.pedido.id);

              return (
                <div key={fila.pedido.id} className="px-4 py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-mono text-[17px] font-semibold tracking-widest">
                      {fila.pedido.codigo}
                    </p>
                    <p className="text-sm font-semibold tabular-nums">
                      {money.format(fila.pedido.total)}
                    </p>
                  </div>

                  <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                    {fila.pedido.cliente && (
                      <span className="font-medium text-foreground">{fila.pedido.cliente} · </span>
                    )}
                    {fila.pedido.conjunto} · {fila.pedido.color} ·{" "}
                    {fila.pedido.talla}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-medium",
                        estilo.pill,
                      )}
                    >
                      {estado}
                    </span>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-white/[0.07] dark:text-zinc-300">
                      {envio?.fechaEnvio
                        ? fechaLarga(envio.fechaEnvio)
                        : "Sin programar"}
                    </span>
                  </div>

                  {envio && <ProgramadorEnvio envio={envio} />}
                  {envio?.nota && <p className="mt-1.5 text-xs text-muted-foreground">{envio.nota}</p>}
                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <p className="text-[13px] text-muted-foreground">
                      Pagado el {fila.pedido.fecha}
                    </p>
                    <div className="flex flex-wrap items-center gap-1">
                      {envio && (
                        <Button size="sm" variant="ghost" onClick={() => setHistorialPedido(fila.pedido)}>Historial</Button>
                      )}
                      {puedeProgramar && (
                        <Button
                          variant="outline"
                          size="icon-sm"
                          disabled={verificando}
                          aria-label={`Programar envío del pedido ${fila.pedido.numero}`}
                          onClick={() => abrirProgramacion([fila.pedido.id])}
                        >
                          <CalendarTick size={15} />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {mobileRows.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No hay envíos con esos filtros.
              </p>
            )}
          </div>

          <div className="hidden sm:block">
            <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 pl-4">
                  <Checkbox
                    checked={allSelected}
                    disabled={pageIds.length === 0 || verificando}
                    onCheckedChange={(checked) => toggleAll(checked === true)}
                    aria-label="Seleccionar todos los envíos"
                  />
                </TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Pagado el</TableHead>
                <TableHead className="hidden lg:table-cell">
                  Cliente
                </TableHead>
                <TableHead>Conjunto</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Fecha de envío</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-10 pr-4">
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {desktopRows.map((fila) => {
                const estado = estadoDe(fila);
                const estilo = estadoStyles[estado];
                const envio = fila.envio;
                const puedeProgramar = programables.has(fila.pedido.id);
                const puedeDespachar = estado === "Programado" && fila.pedido.estado === "Pagado";

                return (
                  <TableRow
                    key={fila.pedido.id}
                    data-state={
                      puedeProgramar && selected.includes(fila.pedido.id) ? "selected" : undefined
                    }
                  >
                    <TableCell className="pl-4">
                      <Checkbox
                        disabled={!puedeProgramar || verificando}
                        checked={puedeProgramar && selected.includes(fila.pedido.id)}
                        onCheckedChange={(checked) =>
                          setSelected((prev) =>
                            checked === true
                              ? [...prev, fila.pedido.id]
                              : prev.filter((id) => id !== fila.pedido.id),
                          )
                        }
                        aria-label={`Seleccionar pedido ${fila.pedido.numero}`}
                      />
                    </TableCell>
                    <TableCell className="font-mono font-medium tracking-wider">
                      {fila.pedido.codigo}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fila.pedido.fecha}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {fila.pedido.cliente ? (
                        <div className="flex items-center gap-2">
                          <span className="relative flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[9px] font-semibold">
                            {fila.pedido.cliente.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="max-w-[120px] truncate text-xs">
                            {fila.pedido.cliente}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">
                      {fila.pedido.conjunto}
                      <p className="text-[11px] font-normal text-muted-foreground">
                        {fila.pedido.color} · Talla {fila.pedido.talla}
                      </p>
                      {fila.pedido.live && (
                        <p className="text-[11px] font-normal text-muted-foreground md:hidden">
                          @{fila.pedido.live}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {money.format(fila.pedido.total)}
                    </TableCell>
                    <TableCell>
                      {envio?.fechaEnvio ? (
                        <button
                          type="button"
                          onClick={() => abrirProgramacion([fila.pedido.id])}
                          disabled={!puedeProgramar || verificando}
                          title={puedeProgramar ? "Reprogramar envío" : undefined}
                          className="flex flex-col items-start text-left transition-colors hover:text-foreground"
                        >
                          <span className="font-medium">
                            {fechaLarga(envio.fechaEnvio)}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {etiquetaDia(envio.fechaEnvio, hoy)}
                          </span>
                        </button>
                      ) : puedeProgramar ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={verificando}
                          onClick={() => abrirProgramacion([fila.pedido.id])}
                        >
                          <CalendarTick size={14} data-icon="inline-start" />
                          Programar
                        </Button>
                      ) : <span className="text-muted-foreground">—</span>}
                      {envio && <ProgramadorEnvio envio={envio} />}
                      {envio?.nota && <p className="mt-1 max-w-40 truncate text-xs text-muted-foreground" title={envio.nota}>{envio.nota}</p>}
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                          estilo.pill,
                        )}
                      >
                        <span
                          className={cn("size-1.5 rounded-full", estilo.dot)}
                        />
                        {estado}
                      </span>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      {(envio || puedeProgramar || puedeDespachar || estado === "En camino") && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Acciones para el envío del pedido ${fila.pedido.numero}`}
                            >
                              <MoreH size={16} weight="Filled" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuLabel>
                              Código {fila.pedido.codigo}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {puedeProgramar && (
                              <DropdownMenuItem
                                disabled={verificando}
                                onSelect={() => abrirProgramacion([fila.pedido.id])}
                              >
                                <CalendarTick size={16} />
                                {envio?.fechaEnvio
                                  ? "Reprogramar envío"
                                  : "Programar envío"}
                              </DropdownMenuItem>
                            )}
                            {puedeDespachar && (
                              <DropdownMenuItem
                                onSelect={() => cambiarEstado(fila, "En camino")}
                              >
                                <Truck size={16} />
                                Marcar en camino
                              </DropdownMenuItem>
                            )}
                            {estado === "En camino" && (
                              <DropdownMenuItem
                                onSelect={() => cambiarEstado(fila, "Entregado")}
                              >
                                <TruckTick size={16} />
                                Marcar entregado
                              </DropdownMenuItem>
                            )}
                            {envio && (
                              <DropdownMenuItem onSelect={() => setHistorialPedido(fila.pedido)}>
                                Ver historial
                              </DropdownMenuItem>
                            )}
                            {puedeReprogramar && envio?.fechaEnvio && fila.pedido.estado === "Pagado" && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onSelect={() => anularProgramacion(fila)}
                                >
                                  <X size={16} />
                                  Quitar programación
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}

              {desktopRows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    {fechaFiltro
                      ? "No hay envíos programados para ese día."
                      : "Aún no hay ventas pagadas listas para enviar."}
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
                  Mostrando {mobileRows.length} de {filtradas.length}
                </span>
                <span className="hidden sm:inline">
                  Mostrando {filtradas.length === 0 ? 0 : start + 1}–
                  {Math.min(start + PAGE_SIZE, filtradas.length)} de{" "}
                  {filtradas.length}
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
                      Math.min(value + MOBILE_PAGE_SIZE, filtradas.length),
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

      {historialPedido && <HistorialEnvioDialog
        key={historialPedido.id}
        pedidoId={historialPedido.id}
        codigo={historialPedido.codigo}
        onClose={() => setHistorialPedido(undefined)}
      />}

      <Dialog
        open={programarIds.length > 0}
        onOpenChange={(open) => {
          if (!open) cerrarProgramacion();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {programarIds.length === 1 ? "Programar envío" : "Programar envíos"}
            </DialogTitle>
            <DialogDescription>
              {programarIds.length === 1
                ? `Código ${filas.find((fila) => fila.pedido.id === programarIds[0])?.pedido.codigo ?? ""}`
                : `${programarIds.length} pedidos seleccionados`}{" "}
              · Define el día de despacho.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="fecha-envio">Fecha de envío</Label>
              <DatePicker
                id="fecha-envio"
                disabled={verificando}
                value={fechaEnvio}
                min={hoy || undefined}
                onChange={(valor) => {
                  setFechaEnvio(valor);
                  setErrorFecha(undefined);
                }}
                aria-invalid={Boolean(errorFecha)}
              />
              {errorFecha ? (
                <p className="text-xs text-destructive">{errorFecha}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {fechaEnvio
                    ? etiquetaDia(fechaEnvio, hoy)
                    : "Selecciona un día"}
                </p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="nota-envio">Nota (opcional)</Label>
              <Input
                disabled={verificando}
                id="nota-envio"
                maxLength={16000}
                value={nota}
                onChange={(event) => setNota(event.target.value)}
                placeholder="Ej. Entregar en agencia de Miraflores"
                autoComplete="off"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={cerrarProgramacion}>
              Cancelar
            </Button>
            <Button onClick={confirmarProgramacion} disabled={verificando}>
              <Check size={16} />
              Guardar programación
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
