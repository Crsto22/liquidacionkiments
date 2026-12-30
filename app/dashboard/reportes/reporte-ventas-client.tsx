"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import ResumenReportes from "./resumen-reportes";
import {
  Calendar,
  Check,
  CloseCircle,
  Filter,
  Refresh,
  User,
} from "reicon-react";
import { Button } from "@/components/ui/button";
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
import { useAuth } from "@/lib/auth/auth-context";
import { esRolAdministrador } from "@/lib/auth/roles";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import {
  periodoInicialReporte,
  type RangoReporteVentas,
  type ReporteVentas,
} from "@/lib/reportes-types";
import { cn } from "@/lib/utils";

const panel =
  "overflow-hidden rounded-2xl bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";
const chip =
  "inline-flex h-10 items-center gap-1.5 rounded-full bg-[#f6f8f7] px-3.5 text-xs font-medium text-muted-foreground dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";
const botonSuave =
  "h-10 shrink-0 rounded-full border-0 bg-[#f6f8f7] shadow-none ring-0 hover:bg-zinc-200/70 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10 dark:hover:bg-white/10";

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

function CargandoReporte() {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">Cargando ventas…</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {["uno", "dos", "tres", "cuatro"].map((clave) => (
          <Skeleton key={clave} className="h-[152px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {["a", "b", "c"].map((clave) => (
          <Skeleton key={clave} className="h-[72px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Skeleton className="h-80 rounded-2xl xl:col-span-3" />
        <Skeleton className="h-80 rounded-2xl xl:col-span-2" />
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Skeleton className="h-72 rounded-2xl xl:col-span-2" />
        <Skeleton className="h-72 rounded-2xl xl:col-span-3" />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        {["x", "y", "z"].map((clave) => (
          <Skeleton key={clave} className="h-72 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

function ErrorReporte({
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
        <Refresh size={14} aria-hidden="true" />
        Reintentar
      </Button>
    </div>
  );
}

function ReporteDiario() {
  const [inicial] = useState(periodoInicialReporte);
  const [rango, setRango] = useState<RangoReporteVentas>(inicial);
  const [filtros, setFiltros] = useState<RangoReporteVentas>(inicial);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [usuarios, setUsuarios] = useState<UsuarioDashboard[]>();
  const [errorUsuarios, setErrorUsuarios] = useState("");
  const [intentoUsuarios, setIntentoUsuarios] = useState(0);
  const [resultado, setResultado] = useState<
    { reporte: ReporteVentas } | { error: string }
  >();
  const [errorRango, setErrorRango] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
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
  }, [intentoUsuarios]);

  useEffect(() => {
    const controller = new AbortController();
    const parametros = new URLSearchParams({
      desde: filtros.desde,
      hasta: filtros.hasta,
    });
    if (filtros.usuarioId) parametros.set("usuarioId", filtros.usuarioId);
    void consultarLiquidaciones<ReporteVentas>(
      "/api/reportes/ventas?" + parametros.toString(),
      "No se pudo cargar el reporte de ventas.",
      { signal: controller.signal },
    )
      .then((reporte) => {
        if (!controller.signal.aborted) setResultado({ reporte });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResultado({
            error:
              error instanceof Error
                ? error.message
                : "No se pudo cargar el reporte de ventas.",
          });
        }
      });
    return () => controller.abort();
  }, [filtros, intento]);

  function cambiarFiltrosAbiertos(abierto: boolean) {
    if (abierto) {
      setRango({ ...filtros });
      setErrorRango("");
    }
    setFiltrosAbiertos(abierto);
  }

  function aplicar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!rango.desde || !rango.hasta) {
      setErrorRango("Selecciona la fecha inicial y la final.");
      return;
    }
    if (rango.desde > rango.hasta) {
      setErrorRango("La fecha inicial debe ser anterior o igual a la final.");
      return;
    }
    setErrorRango("");
    setResultado(undefined);
    setFiltros({ ...rango });
    setFiltrosAbiertos(false);
  }

  function restablecer() {
    const nuevo = periodoInicialReporte();
    setRango(nuevo);
    setFiltros(nuevo);
    setResultado(undefined);
    setErrorRango("");
    setFiltrosAbiertos(false);
    setIntento((actual) => actual + 1);
  }

  function recargar() {
    setResultado(undefined);
    setIntento((actual) => actual + 1);
  }

  const reporte =
    resultado && "reporte" in resultado ? resultado.reporte : undefined;
  const usuario = usuarios?.find(
    (item) => String(item.idUsuario) === filtros.usuarioId,
  );
  const cambioFechas =
    filtros.desde !== inicial.desde || filtros.hasta !== inicial.hasta;
  const activos = (cambioFechas ? 1 : 0) + (filtros.usuarioId ? 1 : 0);

  return (
    <div className="w-full space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Popover open={filtrosAbiertos} onOpenChange={cambiarFiltrosAbiertos}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Abrir filtros de reportes"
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
                    htmlFor="reportes-desde"
                    className="text-xs text-muted-foreground"
                  >
                    Desde
                  </Label>
                  <DatePicker
                    id="reportes-desde"
                    value={rango.desde}
                    onChange={(valor) =>
                      setRango((actual) => ({
                        ...actual,
                        desde: valor,
                      }))
                    }
                    className="h-9"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label
                    htmlFor="reportes-hasta"
                    className="text-xs text-muted-foreground"
                  >
                    Hasta
                  </Label>
                  <DatePicker
                    id="reportes-hasta"
                    value={rango.hasta}
                    onChange={(valor) =>
                      setRango((actual) => ({
                        ...actual,
                        hasta: valor,
                      }))
                    }
                    className="h-9"
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label
                  htmlFor="reportes-usuario"
                  className="text-xs text-muted-foreground"
                >
                  Usuario
                </Label>
                <Select
                  value={rango.usuarioId || "todos"}
                  onValueChange={(value) =>
                    setRango((actual) => ({
                      ...actual,
                      usuarioId: value === "todos" ? undefined : value,
                    }))
                  }
                >
                  <SelectTrigger id="reportes-usuario" className="h-9 w-full">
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
                  onClick={restablecer}
                >
                  Últimos 30 días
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
          {fechaFiltro(filtros.desde)} – {fechaFiltro(filtros.hasta)}
        </span>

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

        {activos > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={restablecer}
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
            aria-label="Actualizar reportes"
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

      {!resultado && <CargandoReporte />}
      {resultado && "error" in resultado && (
        <ErrorReporte mensaje={resultado.error} onReintentar={recargar} />
      )}
      {reporte && <ResumenReportes reporte={reporte} />}
    </div>
  );
}

export default function ReporteVentas() {
  const { user } = useAuth();
  const router = useRouter();
  const permitido = esRolAdministrador(user?.rol);

  useEffect(() => {
    if (user && !permitido) router.replace("/dashboard");
  }, [permitido, router, user]);

  return permitido ? <ReporteDiario key={user?.idUsuario} /> : null;
}
