"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Calendar,
  CartShopping,
  Chart,
  Check,
  CloseCircle,
  DollarCircle,
  Filter,
  Hanger,
  MoneyRecive,
  Refresh,
  User,
} from "reicon-react";
import BarChart from "@/components/kokonutui/bar-chart";
import MetricCard from "@/components/kokonutui/metric-card";
import { Sparkline } from "@/components/kokonutui/sparkline";
import SpendingRing from "@/components/kokonutui/spending-ring";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ADMIN_ROLE } from "@/lib/auth/roles";
import { useAuth } from "@/lib/auth/auth-context";
import type {
  FiltrosDashboardVentas,
  ResumenDashboardVentas,
} from "@/lib/dashboard-ventas-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { cn } from "@/lib/utils";

const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
const numero = new Intl.NumberFormat("es-PE");
const formatoMes = new Intl.DateTimeFormat("es-PE", { month: "short", timeZone: "UTC" });
const formatoMesConAnio = new Intl.DateTimeFormat("es-PE", { month: "short", year: "2-digit", timeZone: "UTC" });

const panel =
  "overflow-hidden rounded-2xl bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";
const chip =
  "inline-flex h-10 items-center gap-1.5 rounded-full bg-[#f6f8f7] px-3.5 text-xs font-medium text-muted-foreground dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";
const botonSuave =
  "h-10 shrink-0 rounded-full border-0 bg-[#f6f8f7] shadow-none ring-0 hover:bg-zinc-200/70 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10 dark:hover:bg-white/10";

const colores = [
  { stroke: "stroke-blue-600 dark:stroke-blue-500", dot: "bg-blue-600 dark:bg-blue-500" },
  { stroke: "stroke-rose-600 dark:stroke-rose-500", dot: "bg-rose-600 dark:bg-rose-500" },
  { stroke: "stroke-emerald-600 dark:stroke-emerald-500", dot: "bg-emerald-600 dark:bg-emerald-500" },
  { stroke: "stroke-violet-600 dark:stroke-violet-500", dot: "bg-violet-600 dark:bg-violet-500" },
  { stroke: "stroke-amber-600 dark:stroke-amber-500", dot: "bg-amber-600 dark:bg-amber-500" },
];

const sinFiltros = { desde: "", hasta: "", usuarioId: "" };
type UsuarioDashboard = { idUsuario: number; nombre: string; apellido: string };

function nombreUsuario(usuario: UsuarioDashboard) {
  return (
    [usuario.nombre, usuario.apellido].filter(Boolean).join(" ").trim() ||
    "Usuario #" + usuario.idUsuario
  );
}

function fechaFiltro(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day, 12).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function textoPeriodo(filtros: FiltrosDashboardVentas) {
  if (filtros.desde && filtros.hasta) {
    return `${fechaFiltro(filtros.desde)} – ${fechaFiltro(filtros.hasta)}`;
  }
  if (filtros.desde) return `Desde ${fechaFiltro(filtros.desde)}`;
  if (filtros.hasta) return `Hasta ${fechaFiltro(filtros.hasta)}`;
  return "Todo el periodo";
}

function ResumenVentas({ datos }: { datos: ResumenDashboardVentas }) {
  const tarjetas = [
    {
      label: "Ventas totales",
      value: money.format(datos.ventasTotales),
      tendencia: "ventas" as const,
      icon: DollarCircle,
      iconClass: "bg-white/10 text-white",
      linea: "text-teal-300",
      cardClass:
        "border-0 bg-gradient-to-br from-[#0a1c45] via-blue-950 to-indigo-950 text-white",
      labelClass: "text-white/70",
      destacada: true,
    },
    {
      label: "Pedidos",
      value: numero.format(datos.pedidos),
      tendencia: "pedidos" as const,
      icon: CartShopping,
      iconClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
      linea: "text-sky-500",
      labelClass: undefined,
      cardClass: undefined,
      destacada: false,
    },
    {
      label: "Pedidos pendientes",
      value: numero.format(datos.pendientes),
      tendencia: "pendientes" as const,
      icon: MoneyRecive,
      iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      linea: "text-amber-500",
      labelClass: undefined,
      cardClass: undefined,
      destacada: false,
    },
    {
      label: "Pedidos pagados",
      value: numero.format(datos.pagados),
      tendencia: "pagados" as const,
      icon: Hanger,
      iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      linea: "text-emerald-500",
      labelClass: undefined,
      cardClass: undefined,
      destacada: false,
    },
  ];

  const categorias = datos.categorias.map(({ nombre, importe }, i) => ({
    name: nombre,
    amount: importe,
    ...colores[i % colores.length],
  }));
  const nombresCategorias = categorias.map(({ name }) => name);
  const claveCategorias = JSON.stringify(nombresCategorias);
  const mostrarAnio =
    datos.meses[0]?.mes.slice(0, 4) !== datos.meses.at(-1)?.mes.slice(0, 4);
  const meses = datos.meses.map(({ mes, importe }) => ({
    label: (mostrarAnio ? formatoMesConAnio : formatoMes).format(
      new Date(mes + "-01T00:00:00Z"),
    ),
    importe,
  }));
  const maximoDias = Math.min(90, datos.evolucion.length);
  const periodos = [...[7, 30, 90].filter((dias) => dias < maximoDias), maximoDias];
  const tieneEvolucion = datos.evolucion.some(({ parts }) =>
    parts.some((importe) => importe > 0),
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {tarjetas.map(
          ({
            label,
            value,
            tendencia,
            icon: Icon,
            iconClass,
            linea,
            cardClass,
            labelClass,
            destacada,
          }) => (
            <Card
              key={label}
              className={cn(
                panel,
                "relative gap-0 py-0 transition-shadow hover:shadow-md",
                cardClass,
              )}
            >
              {destacada && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 -right-14 size-56 rounded-full bg-sky-400/20 blur-3xl"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 -left-16 size-56 rounded-full bg-indigo-500/20 blur-3xl"
                  />
                </>
              )}
              <CardContent className="relative flex h-full flex-col justify-between gap-4 p-4 sm:gap-6 sm:p-5">
                <div className="flex items-start justify-between gap-2 sm:gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg sm:size-10 sm:rounded-xl",
                      iconClass,
                    )}
                  >
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <Sparkline
                    data={datos.tendencias.map((dia) => dia[tendencia])}
                    className={cn(linea, "h-7 w-11 sm:h-8 sm:w-16")}
                    label={
                      "Tendencia de " +
                      label.toLowerCase() +
                      " en los últimos días del periodo"
                    }
                  />
                </div>
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-[11px] leading-tight font-medium sm:text-xs",
                      labelClass ?? "text-muted-foreground",
                    )}
                  >
                    {label}
                  </p>
                  <p className="mt-1 text-lg leading-tight font-semibold tracking-tight break-words tabular-nums sm:mt-1.5 sm:text-2xl xl:text-[1.7rem]">
                    {value}
                  </p>
                </div>
              </CardContent>
            </Card>
          ),
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <BarChart
          title="Ventas pagadas por mes"
          data={meses}
          className={cn(
            "h-full rounded-2xl border-0 p-4 sm:p-5 xl:col-span-3",
            panel,
          )}
        />
        {categorias.length ? (
          <SpendingRing
            key={claveCategorias}
            title="Ventas por categoría"
            categories={categorias}
            currency="PEN"
            showChange={false}
            fractionDigits={2}
            className={cn(
              "h-full max-w-none rounded-2xl border-0 p-4 sm:p-5 xl:col-span-2",
              panel,
            )}
          />
        ) : (
          <GraficaVacia titulo="Ventas por categoría" className="xl:col-span-2">
            Sin ventas pagadas.
          </GraficaVacia>
        )}
      </div>

      {tieneEvolucion ? (
        <MetricCard
          key={claveCategorias + "/" + maximoDias}
          label="Evolución de ventas"
          segments={nombresCategorias}
          data={datos.evolucion}
          events={[]}
          periods={periodos}
          defaultPeriod={Math.min(30, maximoDias)}
          format="currency"
          currency="PEN"
          maximumFractionDigits={2}
          className={cn(
            "h-full max-w-none rounded-2xl border-0 p-4 sm:p-5",
            panel,
          )}
        />
      ) : (
        <GraficaVacia titulo="Evolución de ventas">
          Sin ventas pagadas en el periodo.
        </GraficaVacia>
      )}
    </div>
  );
}

function GraficaVacia({
  titulo,
  className,
  children,
}: {
  titulo: string;
  className?: string;
  children: string;
}) {
  return (
    <Card className={cn(panel, "h-full", className)}>
      <CardHeader>
        <h2 className="text-sm font-medium">{titulo}</h2>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Chart size={18} aria-hidden="true" />
        </span>
        <p className="text-sm text-muted-foreground">{children}</p>
      </CardContent>
    </Card>
  );
}

function CargandoVentas() {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">Cargando ventas…</span>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {["uno", "dos", "tres", "cuatro"].map((clave) => (
          <Skeleton key={clave} className="h-[120px] rounded-2xl sm:h-[136px]" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Skeleton className="h-72 rounded-2xl sm:h-80 xl:col-span-3" />
        <Skeleton className="h-72 rounded-2xl sm:h-80 xl:col-span-2" />
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </div>
  );
}

function ErrorVentas({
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
      <span className="flex size-11 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
        <CloseCircle size={20} aria-hidden="true" />
      </span>
      <p role="alert" className="max-w-md text-sm text-muted-foreground">
        {mensaje}
      </p>
      <Button variant="outline" size="sm" onClick={onReintentar}>
        <Refresh size={14} />
        Reintentar
      </Button>
    </div>
  );
}

function CargaVentas({ esAdministrador }: { esAdministrador: boolean }) {
  const [captura, setCaptura] = useState(sinFiltros);
  const [filtros, setFiltros] = useState<FiltrosDashboardVentas>({});
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [usuarios, setUsuarios] = useState<UsuarioDashboard[]>();
  const [errorUsuarios, setErrorUsuarios] = useState("");
  const [intentoUsuarios, setIntentoUsuarios] = useState(0);
  const [errorRango, setErrorRango] = useState("");
  const [resultado, setResultado] = useState<
    { datos: ResumenDashboardVentas } | { error: string }
  >();
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!esAdministrador) return;
    const controller = new AbortController();
    void consultarLiquidaciones<{ usuarios: UsuarioDashboard[] }>(
      "/api/kiments/usuarios",
      "No se pudo cargar la lista de usuarios.",
      { signal: controller.signal },
    )
      .then(({ usuarios }) => {
        if (controller.signal.aborted) return;
        setUsuarios(
          usuarios.sort((a, b) =>
            nombreUsuario(a).localeCompare(nombreUsuario(b), "es"),
          ),
        );
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setErrorUsuarios(
            error instanceof Error
              ? error.message
              : "No se pudo cargar la lista de usuarios.",
          );
        }
      });
    return () => controller.abort();
  }, [esAdministrador, intentoUsuarios]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filtros.desde) params.set("desde", filtros.desde);
    if (filtros.hasta) params.set("hasta", filtros.hasta);
    if (esAdministrador && filtros.usuarioId) {
      params.set("usuarioId", filtros.usuarioId);
    }
    let lectura: AbortController | undefined;
    function cargar() {
      lectura?.abort();
      const controller = new AbortController();
      lectura = controller;
      void consultarLiquidaciones<ResumenDashboardVentas>(
        "/api/dashboard/ventas?" + params.toString(),
        "No se pudo cargar el resumen de ventas.",
        { signal: controller.signal },
      )
        .then((datos) => {
          if (!controller.signal.aborted) setResultado({ datos });
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setResultado({
              error:
                error instanceof Error
                  ? error.message
                  : "No se pudo cargar el resumen de ventas.",
            });
          }
        });
    }
    cargar();
    window.addEventListener("focus", cargar);
    return () => {
      lectura?.abort();
      window.removeEventListener("focus", cargar);
    };
  }, [esAdministrador, filtros, intento]);

  function cambiarFiltrosAbiertos(abierto: boolean) {
    if (abierto) {
      setCaptura({
        desde: filtros.desde ?? "",
        hasta: filtros.hasta ?? "",
        usuarioId: filtros.usuarioId ?? "",
      });
      setErrorRango("");
    }
    setFiltrosAbiertos(abierto);
  }

  function aplicar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (captura.desde && captura.hasta && captura.desde > captura.hasta) {
      setErrorRango("La fecha inicial debe ser anterior o igual a la final.");
      return;
    }
    setErrorRango("");
    setResultado(undefined);
    setFiltros({ ...captura });
    setFiltrosAbiertos(false);
  }

  function limpiar() {
    setCaptura(sinFiltros);
    setErrorRango("");
    setResultado(undefined);
    setFiltros({});
    setFiltrosAbiertos(false);
  }

  function recargar() {
    setResultado(undefined);
    setIntento((actual) => actual + 1);
  }

  const usuario = usuarios?.find(
    (item) => String(item.idUsuario) === filtros.usuarioId,
  );
  const activos = [
    filtros.desde,
    filtros.hasta,
    esAdministrador ? filtros.usuarioId : "",
  ].filter(Boolean).length;

  return (
    <div className="w-full space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Popover open={filtrosAbiertos} onOpenChange={cambiarFiltrosAbiertos}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Abrir filtros de ventas"
              className={cn(
                botonSuave,
                "gap-2 px-4 text-sm font-medium",
                activos > 0 &&
                  "border-transparent bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500",
              )}
            >
              <Filter size={16} aria-hidden="true" />
              Filtros
              {activos > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-semibold text-white">
                  {activos}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={8}
            className="w-[22rem] max-w-[calc(100vw-2rem)] gap-0 rounded-2xl p-4"
          >
            <form onSubmit={aplicar} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label
                    htmlFor="dashboard-desde"
                    className="text-xs text-muted-foreground"
                  >
                    Desde
                  </Label>
                  <DatePicker
                    id="dashboard-desde"
                    value={captura.desde}
                    onChange={(valor) =>
                      setCaptura({ ...captura, desde: valor })
                    }
                    className="h-9"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label
                    htmlFor="dashboard-hasta"
                    className="text-xs text-muted-foreground"
                  >
                    Hasta
                  </Label>
                  <DatePicker
                    id="dashboard-hasta"
                    value={captura.hasta}
                    onChange={(valor) =>
                      setCaptura({ ...captura, hasta: valor })
                    }
                    className="h-9"
                  />
                </div>
              </div>

              {esAdministrador && (
                <div className="grid gap-1.5">
                  <Label
                    htmlFor="dashboard-usuario"
                    className="text-xs text-muted-foreground"
                  >
                    Usuario
                  </Label>
                  <Select
                    value={captura.usuarioId || "todos"}
                    onValueChange={(value) =>
                      setCaptura({
                        ...captura,
                        usuarioId: value === "todos" ? "" : value,
                      })
                    }
                  >
                    <SelectTrigger id="dashboard-usuario" className="h-9 w-full">
                      <SelectValue placeholder="Todo el equipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todo el equipo</SelectItem>
                      {usuarios?.map((item) => (
                        <SelectItem
                          key={item.idUsuario}
                          value={String(item.idUsuario)}
                        >
                          {nombreUsuario(item)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!usuarios && !errorUsuarios && (
                    <p className="text-[11px] text-muted-foreground">
                      Cargando usuarios…
                    </p>
                  )}
                  {errorUsuarios && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-destructive">
                      <p role="alert">{errorUsuarios}</p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                          setErrorUsuarios("");
                          setIntentoUsuarios((i) => i + 1);
                        }}
                      >
                        Reintentar
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {errorRango && (
                <p
                  role="alert"
                  className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {errorRango}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 border-t pt-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={limpiar}
                >
                  Limpiar
                </Button>
                <Button type="submit" size="sm" className="gap-1.5">
                  <Check size={14} aria-hidden="true" />
                  Aplicar filtros
                </Button>
              </div>
            </form>
          </PopoverContent>
        </Popover>

        <span className={chip}>
          <Calendar size={14} aria-hidden="true" />
          {textoPeriodo(filtros)}
        </span>

        {esAdministrador && (
          <span className={cn(chip, "max-w-full")}>
            <User size={14} aria-hidden="true" />
            <span className="truncate">
              {usuario
                ? nombreUsuario(usuario)
                : filtros.usuarioId
                  ? `Usuario #${filtros.usuarioId}`
                  : "Todo el equipo"}
            </span>
          </span>
        )}

        {activos > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={limpiar}
            className="h-10 gap-1.5 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
          >
            <CloseCircle size={14} aria-hidden="true" />
            Limpiar filtros
          </Button>
        )}

        <div className="ml-auto">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={recargar}
            aria-label="Actualizar dashboard"
            title="Actualizar"
            className={cn(botonSuave, "size-10 rounded-full")}
          >
            <Refresh
              size={16}
              aria-hidden="true"
              className={cn(!resultado && "animate-spin")}
            />
          </Button>
        </div>
      </div>

      {!resultado && <CargandoVentas />}
      {resultado && "error" in resultado && (
        <ErrorVentas mensaje={resultado.error} onReintentar={recargar} />
      )}
      {resultado && "datos" in resultado && (
        <ResumenVentas datos={resultado.datos} />
      )}
    </div>
  );
}

export default function DashboardVentas() {
  const { user } = useAuth();
  return (
    user && (
      <CargaVentas
        key={user.idUsuario + "/" + user.rol}
        esAdministrador={user.rol.trim().toUpperCase() === ADMIN_ROLE}
      />
    )
  );
}
