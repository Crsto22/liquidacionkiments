"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bank,
  Card,
  CloseCircle,
  Edit,
  MoreH,
  Plus,
  Refresh,
  Search,
  TickSquare,
  Wallet,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import { Card as UiCard, CardContent } from "@/components/ui/card";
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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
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
import type { MetodoCobro } from "@/lib/cuentas-cobro-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const ruta = "/api/metodos-pago";
const nuevo: MetodoCobro = {
  id: "",
  nombre: "",
  activo: true,
  requiereBanco: false,
};

const panel =
  "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";

type TabMetodos = "todos" | "activos" | "inactivos";

const logosMetodo: Record<string, { src: string; icono: boolean }> = {
  yape: { src: "/img/pagos/yape.png", icono: true },
  plin: { src: "/img/pagos/plin.png", icono: true },
  interbank: { src: "/img/pagos/interbank.png", icono: true },
  bcp: { src: "/img/pagos/bcp.png", icono: false },
};

const estadoStyles = {
  Activo:
    "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  Inactivo:
    "bg-zinc-500/10 text-zinc-600 dark:bg-zinc-500/15 dark:text-zinc-400",
} as const;

const bancoStyles =
  "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400";

function IconoMetodo({ nombre }: { nombre: string }) {
  const logo = logosMetodo[nombre.trim().toLowerCase()];

  if (logo?.icono) {
    return (
      <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 ring-1 ring-black/5 dark:ring-white/10">
        <Image
          src={logo.src}
          alt={nombre}
          width={64}
          height={64}
          className="size-full object-contain"
        />
      </span>
    );
  }

  if (logo) {
    return (
      <span className="flex h-9 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white px-1.5 ring-1 ring-black/5 dark:ring-white/10">
        <Image
          src={logo.src}
          alt={nombre}
          width={120}
          height={42}
          className="h-auto w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white dark:bg-zinc-700">
      <Bank size={16} aria-hidden="true" />
    </span>
  );
}

function CargandoMetodos() {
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
              <Skeleton className="h-8 w-full rounded-md" />
            </div>
          </div>
        ))}
      </div>

      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Método</TableHead>
              <TableHead>Requiere banco</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-10 pr-4">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 3 }).map((_, index) => (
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
                  <Skeleton className="h-5 w-14 rounded-full" />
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

function ErrorMetodos({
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
          No se pudieron cargar los métodos de pago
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

export default function MetodosPagoPage() {
  const { user } = useAuth();
  const administrador = esRolAdministrador(user?.rol);
  const [metodos, setMetodos] = useState<MetodoCobro[] | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [intento, setIntento] = useState(0);
  const [edicion, setEdicion] = useState<MetodoCobro>();
  const [errorGuardar, setErrorGuardar] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [tab, setTab] = useState<TabMetodos>("todos");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!administrador) return;
    const control = new AbortController();
    void consultarLiquidaciones<{ metodos: MetodoCobro[] }>(
      ruta,
      "No se pudieron cargar los métodos.",
      { signal: control.signal },
    )
      .then(({ metodos }) => {
        if (control.signal.aborted) return;
        setMetodos(metodos);
        setErrorCarga("");
      })
      .catch((fallo: unknown) => {
        if (!control.signal.aborted) {
          setErrorCarga(
            fallo instanceof Error
              ? fallo.message
              : "No se pudieron cargar los métodos.",
          );
        }
      })
      .finally(() => {
        if (!control.signal.aborted) setCargando(false);
      });
    return () => control.abort();
  }, [administrador, intento]);

  function recargar() {
    setCargando(true);
    setErrorCarga("");
    setIntento((n) => n + 1);
  }

  function abrirNuevo() {
    setErrorGuardar("");
    setEdicion({ ...nuevo });
  }

  function abrirEdicion(metodo: MetodoCobro) {
    setErrorGuardar("");
    setEdicion({ ...metodo });
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (!edicion || guardando) return;
    setGuardando(true);
    setErrorGuardar("");
    try {
      const { metodos } = await consultarLiquidaciones<{
        metodos: MetodoCobro[];
      }>(ruta, "No se pudo guardar el método.", {
        method: edicion.id ? "PATCH" : "POST",
        body: JSON.stringify(edicion),
      });
      setMetodos(metodos);
      setEdicion(undefined);
      toast.success(
        edicion.id ? "Método actualizado" : "Método agregado",
      );
    } catch (fallo) {
      setErrorGuardar(
        fallo instanceof Error
          ? fallo.message
          : "No se pudo guardar el método.",
      );
    } finally {
      setGuardando(false);
    }
  }

  if (!administrador) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Solo los administradores pueden gestionar métodos de pago.
      </p>
    );
  }

  const lista = metodos ?? [];
  const activos = lista.filter((metodo) => metodo.activo).length;
  const inactivos = lista.length - activos;
  const conBanco = lista.filter((metodo) => metodo.requiereBanco).length;

  const valorResumen = (valor: number) =>
    metodos ? valor.toString() : errorCarga ? "—" : "…";

  const resumen = [
    {
      label: "Métodos",
      value: valorResumen(lista.length),
      icon: <Card size={16} />,
    },
    {
      label: "Activos",
      value: valorResumen(activos),
      icon: <TickSquare size={16} />,
    },
    {
      label: "Inactivos",
      value: valorResumen(inactivos),
      icon: <CloseCircle size={16} />,
    },
    {
      label: "Con banco",
      value: valorResumen(conBanco),
      icon: <Bank size={16} />,
    },
  ];

  const tabs: { id: TabMetodos; label: string; count: number }[] = [
    { id: "todos", label: "Todos", count: lista.length },
    { id: "activos", label: "Activos", count: activos },
    { id: "inactivos", label: "Inactivos", count: inactivos },
  ];

  const consulta = query.trim().toLowerCase();
  const filtrados = lista
    .filter((metodo) => {
      if (tab === "activos") return metodo.activo;
      if (tab === "inactivos") return !metodo.activo;
      return true;
    })
    .filter(
      (metodo) =>
        !consulta || metodo.nombre.toLowerCase().includes(consulta),
    );

  const cargandoInicial = cargando && !metodos;
  const mensajeVacio =
    lista.length === 0
      ? "Aún no hay métodos de pago registrados."
      : "No se encontraron métodos con esos filtros.";

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      <UiCard className={cn(panel, "gap-0 py-0")}>
        <div className="grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-2 px-4 py-3 text-sm font-medium">
            <Wallet size={16} />
            Métodos de pago
          </div>
          {resumen.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-2 px-4 py-3"
            >
              <div>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-lg font-semibold tracking-tight tabular-nums">
                  {item.value}
                </p>
              </div>
              <span className="mt-0.5 text-muted-foreground">{item.icon}</span>
            </div>
          ))}
        </div>
      </UiCard>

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
                  {metodos ? item.count : "·"}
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
                placeholder="Buscar método"
                aria-label="Buscar método"
                className="h-10 rounded-full border-transparent bg-muted/70 pl-10 sm:h-8 sm:rounded-md sm:border-input sm:bg-transparent sm:pl-8"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={recargar}
              disabled={cargando}
              aria-label="Recargar métodos"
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
              onClick={abrirNuevo}
              disabled={!metodos || cargando}
              aria-label="Nuevo método"
              className="h-10 w-10 shrink-0 rounded-full p-0 sm:h-8 sm:w-auto sm:rounded-md sm:px-3"
            >
              <Plus size={16} data-icon="inline-start" />
              <span className="hidden sm:inline">Nuevo método</span>
            </Button>
          </div>
        </div>

        {errorCarga && metodos && (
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
            <CargandoMetodos />
          ) : errorCarga && !metodos ? (
            <ErrorMetodos mensaje={errorCarga} onReintentar={recargar} />
          ) : (
            <>
              <div className="divide-y sm:hidden">
                {filtrados.map((metodo) => (
                  <div
                    key={metodo.id}
                    className="flex items-start gap-3 px-4 py-3.5"
                  >
                    <IconoMetodo nombre={metodo.nombre} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-semibold">
                          {metodo.nombre}
                        </p>
                      </div>
                      <p className="truncate text-[13px] text-muted-foreground">
                        Método #{metodo.id}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-medium",
                            estadoStyles[
                              metodo.activo ? "Activo" : "Inactivo"
                            ],
                          )}
                        >
                          {metodo.activo ? "Activo" : "Inactivo"}
                        </span>
                        {metodo.requiereBanco && (
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-medium",
                              bancoStyles,
                            )}
                          >
                            Requiere banco
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => abrirEdicion(metodo)}
                          aria-label={`Editar ${metodo.nombre}`}
                          className="h-8 flex-1"
                        >
                          <Edit size={14} />
                          Editar
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}

                {filtrados.length === 0 && (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {mensajeVacio}
                  </p>
                )}
              </div>

              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Método</TableHead>
                      <TableHead>Requiere banco</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="w-10 pr-4">
                        <span className="sr-only">Acciones</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtrados.map((metodo) => (
                      <TableRow key={metodo.id}>
                        <TableCell className="pl-4">
                          <div className="flex items-center gap-3">
                            <IconoMetodo nombre={metodo.nombre} />
                            <div className="min-w-0">
                              <p className="font-medium">
                                <span className="block truncate">
                                  {metodo.nombre}
                                </span>
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                Método #{metodo.id}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {metodo.requiereBanco ? (
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                                bancoStyles,
                              )}
                            >
                              Sí
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              No
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                              estadoStyles[
                                metodo.activo ? "Activo" : "Inactivo"
                              ],
                            )}
                          >
                            {metodo.activo ? "Activo" : "Inactivo"}
                          </span>
                        </TableCell>
                        <TableCell className="w-10 pr-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Acciones para ${metodo.nombre}`}
                              >
                                <MoreH size={16} weight="Filled" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuLabel className="truncate">
                                {metodo.nombre}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => abrirEdicion(metodo)}
                              >
                                <Edit size={16} />
                                Editar método
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}

                    {filtrados.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          {mensajeVacio}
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

      <Dialog
        open={Boolean(edicion)}
        onOpenChange={(open) => {
          if (!open && !guardando) {
            setEdicion(undefined);
            setErrorGuardar("");
          }
        }}
      >
        {edicion && (
          <DialogContent className="sm:max-w-md" showCloseButton={!guardando}>
            <DialogHeader>
              <DialogTitle>
                {edicion.id ? "Editar método" : "Nuevo método"}
              </DialogTitle>
              <DialogDescription>
                {edicion.id
                  ? "Actualiza el nombre o el estado del método de pago."
                  : "El nuevo método aparecerá disponible en Cuentas de cobro."}
              </DialogDescription>
            </DialogHeader>
            <form className="space-y-4" onSubmit={guardar}>
              <div className="grid gap-1.5">
                <Label htmlFor="metodo-nombre">Nombre</Label>
                <Input
                  id="metodo-nombre"
                  autoFocus
                  required
                  maxLength={80}
                  value={edicion.nombre}
                  disabled={guardando}
                  placeholder="Ej. Yape, Plin, Transferencia…"
                  onChange={(event) =>
                    setEdicion({ ...edicion, nombre: event.target.value })
                  }
                />
              </div>

              {edicion.id ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/30 px-3 py-2.5">
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="metodo-activo"
                      className="text-sm font-medium"
                    >
                      Método activo
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Los métodos inactivos no aparecen en operaciones nuevas.
                    </p>
                  </div>
                  <Switch
                    id="metodo-activo"
                    checked={edicion.activo}
                    disabled={guardando}
                    onCheckedChange={(checked) =>
                      setEdicion({ ...edicion, activo: checked })
                    }
                  />
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  El método se creará como activo.
                </p>
              )}

              {errorGuardar && (
                <p role="alert" className="text-sm text-destructive">
                  {errorGuardar}
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={guardando}
                  onClick={() => {
                    setEdicion(undefined);
                    setErrorGuardar("");
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={guardando || !edicion.nombre.trim()}
                  className="gap-1.5"
                >
                  {guardando && <Spinner className="size-3.5" />}
                  {guardando ? "Guardando…" : "Guardar"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
