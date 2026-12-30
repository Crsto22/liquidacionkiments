"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bill,
  Check,
  CloseCircle,
  MoreH,
  Receipt5,
  Refresh,
  Search,
  Settings,
  Shield,
  TickSquare,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { useAuth } from "@/lib/auth/auth-context";
import { esRolAdministrador } from "@/lib/auth/roles";
import {
  etiquetaAmbienteFacturacion,
  numeroComprobante,
  type AmbienteFacturacion,
  type SerieBeta,
  type TipoComprobante,
} from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const panel =
  "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";

type TabSeries = "todos" | "boletas" | "facturas";

const estadoStyles = {
  Activa:
    "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  Inactiva:
    "bg-zinc-500/10 text-zinc-600 dark:bg-zinc-500/15 dark:text-zinc-400",
} as const;

function nombreTipo(tipo: TipoComprobante) {
  return tipo === "BOLETA" ? "Boleta" : "Factura";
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

function CargandoSeries() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="divide-y sm:hidden">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="flex items-start gap-3 px-4 py-3.5">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-3 w-3/5" />
              <div className="flex items-center justify-between gap-2 py-1">
                <Skeleton className="h-3 w-28" />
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
              <TableHead className="pl-4">Serie</TableHead>
              <TableHead>Último correlativo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-10 pr-4">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 2 }).map((_, index) => (
              <TableRow key={index}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-28" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-32" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-16 rounded-full" />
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

function ErrorSeries({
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
          No se pudieron cargar las series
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

export default function SeriesYCorrelativos() {
  const { user } = useAuth();
  const admin = esRolAdministrador(user?.rol);
  const [series, setSeries] = useState<SerieBeta[] | null>(null);
  const [ambiente, setAmbiente] = useState<AmbienteFacturacion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [guardandoTipo, setGuardandoTipo] = useState<TipoComprobante | null>(
    null,
  );
  const [tab, setTab] = useState<TabSeries>("todos");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!admin) return;
    const control = new AbortController();
    void consultarLiquidaciones<{
      series: SerieBeta[];
      ambiente: AmbienteFacturacion;
    }>("/api/facturacion?series", "No se pudieron cargar las series.", {
      signal: control.signal,
    })
      .then((datos) => {
        if (control.signal.aborted) return;
        setSeries(datos.series);
        setAmbiente(datos.ambiente);
        setError("");
      })
      .catch((fallo: unknown) => {
        if (!control.signal.aborted) {
          setError(
            fallo instanceof Error
              ? fallo.message
              : "No se pudieron cargar las series.",
          );
        }
      })
      .finally(() => {
        if (!control.signal.aborted) setCargando(false);
      });
    return () => control.abort();
  }, [admin, intento]);

  function recargar() {
    setCargando(true);
    setError("");
    setIntento((actual) => actual + 1);
  }

  async function cambiarActiva(serie: SerieBeta) {
    if (guardandoTipo) return;
    setGuardandoTipo(serie.tipo);
    setError("");
    try {
      const datos = await consultarLiquidaciones<{ series: SerieBeta[] }>(
        "/api/facturacion?series",
        "No se pudo actualizar la serie.",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tipo: serie.tipo, activa: !serie.activa }),
        },
      );
      setSeries(datos.series);
      toast.success(
        `Serie ${serie.serie} ${serie.activa ? "desactivada" : "activada"}`,
      );
    } catch (fallo) {
      setError(
        fallo instanceof Error
          ? fallo.message
          : "No se pudo actualizar la serie.",
      );
    } finally {
      setGuardandoTipo(null);
    }
  }

  if (!admin) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Solo los administradores pueden gestionar series.
      </p>
    );
  }

  const lista = series ?? [];
  const activas = lista.filter((serie) => serie.activa).length;
  const boletasActivas = lista.filter(
    (serie) => serie.tipo === "BOLETA" && serie.activa,
  ).length;
  const facturasActivas = lista.filter(
    (serie) => serie.tipo === "FACTURA" && serie.activa,
  ).length;
  const etiquetaAmbiente = ambiente
    ? ambiente === "BETA"
      ? "Beta"
      : "Producción"
    : null;

  const valorResumen = (valor: number) =>
    series ? valor.toString() : error ? "—" : "…";

  const resumen = [
    {
      label: "Series activas",
      value: valorResumen(activas),
      icon: <TickSquare size={16} />,
    },
    {
      label: "Boletas activas",
      value: valorResumen(boletasActivas),
      icon: <Receipt5 size={16} />,
    },
    {
      label: "Facturas activas",
      value: valorResumen(facturasActivas),
      icon: <Bill size={16} />,
    },
    {
      label: "Ambiente",
      value: etiquetaAmbiente ?? (error ? "—" : "…"),
      icon: <Shield size={16} />,
    },
  ];

  const tabs: { id: TabSeries; label: string; count: number }[] = [
    { id: "todos", label: "Todas", count: lista.length },
    {
      id: "boletas",
      label: "Boletas",
      count: lista.filter((serie) => serie.tipo === "BOLETA").length,
    },
    {
      id: "facturas",
      label: "Facturas",
      count: lista.filter((serie) => serie.tipo === "FACTURA").length,
    },
  ];

  const consulta = query.trim().toLowerCase();
  const filtradas = lista
    .filter((serie) => {
      if (tab === "boletas") return serie.tipo === "BOLETA";
      if (tab === "facturas") return serie.tipo === "FACTURA";
      return true;
    })
    .filter(
      (serie) =>
        !consulta ||
        serie.serie.toLowerCase().includes(consulta) ||
        nombreTipo(serie.tipo).toLowerCase().includes(consulta) ||
        numeroComprobante(serie.serie, serie.ultimo)
          .toLowerCase()
          .includes(consulta),
    );

  const cargandoInicial = cargando && !series;

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      <Card className={cn(panel, "gap-0 py-0")}>
        <div className="grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-2 px-4 py-3 text-sm font-medium">
            <Settings size={16} />
            Series y correlativos
          </div>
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
                onClick={() => setTab(item.id)}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3 text-[13px] text-muted-foreground",
                  tab === item.id &&
                    "bg-zinc-200/80 text-zinc-900 hover:bg-zinc-200/80 dark:bg-white/10 dark:text-white",
                )}
              >
                {item.label}
                <span className="ml-1.5 text-[11px] opacity-60">
                  {series ? item.count : "·"}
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
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar serie"
                aria-label="Buscar serie"
                className="h-10 rounded-full border-transparent bg-muted/70 pl-10 sm:h-8 sm:rounded-md sm:border-input sm:bg-transparent sm:pl-8"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={recargar}
              disabled={cargando}
              aria-label="Recargar series"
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

        {error && series && (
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
            <CargandoSeries />
          ) : error && !series ? (
            <ErrorSeries mensaje={error} onReintentar={recargar} />
          ) : (
            <>
              <div className="divide-y sm:hidden">
                {filtradas.map((serie) => {
                  const activa = serie.activa;
                  return (
                    <div
                      key={serie.tipo}
                      className="flex items-start gap-3 px-4 py-3.5"
                    >
                      <IconoTipo tipo={serie.tipo} />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold">
                            {nombreTipo(serie.tipo)}
                          </p>
                        </div>
                        <p className="truncate text-[13px] text-muted-foreground">
                          Serie {serie.serie}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-medium",
                              estadoStyles[activa ? "Activa" : "Inactiva"],
                            )}
                          >
                            {activa ? "Activa" : "Inactiva"}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 py-1">
                          <span className="text-[11px] text-muted-foreground">
                            Último correlativo
                          </span>
                          <span className="text-xs font-semibold tabular-nums">
                            {serie.ultimo > 0
                              ? numeroComprobante(serie.serie, serie.ultimo)
                              : "—"}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={guardandoTipo !== null}
                            onClick={() => void cambiarActiva(serie)}
                            aria-label={
                              (activa ? "Desactivar" : "Activar") +
                              " serie " +
                              serie.serie
                            }
                            className="h-8 flex-1"
                          >
                            {activa ? (
                              <CloseCircle size={14} />
                            ) : (
                              <Check size={14} />
                            )}
                            {guardandoTipo === serie.tipo
                              ? "Guardando…"
                              : activa
                                ? "Desactivar serie"
                                : "Activar serie"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filtradas.length === 0 && (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {lista.length === 0
                      ? "No hay series configuradas."
                      : "No se encontraron series con esos filtros."}
                  </p>
                )}
              </div>

              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Serie</TableHead>
                      <TableHead>Último correlativo</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="w-10 pr-4">
                        <span className="sr-only">Acciones</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtradas.map((serie) => {
                      const activa = serie.activa;
                      return (
                        <TableRow key={serie.tipo}>
                          <TableCell className="pl-4">
                            <div className="flex items-center gap-3">
                              <IconoTipo tipo={serie.tipo} />
                              <div className="min-w-0">
                                <p className="font-medium">
                                  <span className="block truncate">
                                    {nombreTipo(serie.tipo)}
                                  </span>
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  Serie {serie.serie}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                            {serie.ultimo > 0
                              ? numeroComprobante(serie.serie, serie.ultimo)
                              : "—"}
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                                estadoStyles[activa ? "Activa" : "Inactiva"],
                              )}
                            >
                              {activa ? "Activa" : "Inactiva"}
                            </span>
                          </TableCell>
                          <TableCell className="w-10 pr-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  disabled={guardandoTipo !== null}
                                  aria-label={`Acciones para ${nombreTipo(serie.tipo)} ${serie.serie}`}
                                >
                                  <MoreH size={16} weight="Filled" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-52">
                                <DropdownMenuLabel className="truncate">
                                  {nombreTipo(serie.tipo)} · {serie.serie}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  disabled={guardandoTipo !== null}
                                  onSelect={() => void cambiarActiva(serie)}
                                >
                                  {activa ? (
                                    <CloseCircle size={16} />
                                  ) : (
                                    <Check size={16} />
                                  )}
                                  {guardandoTipo === serie.tipo
                                    ? "Guardando…"
                                    : activa
                                      ? "Desactivar serie"
                                      : "Activar serie"}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}

                    {filtradas.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          {lista.length === 0
                            ? "No hay series configuradas."
                            : "No se encontraron series con esos filtros."}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </div>
    </div>
  );
}
