"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bank,
  Building,
  Edit,
  MoneyRecive,
  MoreH,
  Plus,
  Refresh,
  Search,
  Trash,
  Users,
  Wallet,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  type MetodoCobro,
  type TitularCobro,
} from "@/lib/cuentas-cobro-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const ruta = "/api/cuentas-cobro";

const panel =
  "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";

type TabCuenta = string;

const tipoStyles: Record<string, string> = {
  Yape: "bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400",
  Plin: "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  BCP: "bg-blue-500/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
  Interbank:
    "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
};

const estadoStyles = {
  Activo:
    "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  Inactivo:
    "bg-zinc-500/10 text-zinc-600 dark:bg-zinc-500/15 dark:text-zinc-400",
} as const;

function iniciales(nombre: string) {
  return nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("");
}

const logosMetodo: Record<string, { src: string; icono: boolean }> = {
  yape: { src: "/img/pagos/yape.png", icono: true },
  plin: { src: "/img/pagos/plin.png", icono: true },
  interbank: { src: "/img/pagos/interbank.png", icono: true },
  bcp: { src: "/img/pagos/bcp.png", icono: false },
};

const bancosSugeridos = [
  { nombre: "BCP", src: "/img/pagos/bcp.png", icono: false },
  { nombre: "Interbank", src: "/img/pagos/interbank.png", icono: true },
];

function LogoMarca({
  src,
  alt,
  icono,
}: {
  src: string;
  alt: string;
  icono: boolean;
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-black/5 dark:ring-white/10",
        icono ? "size-8 p-1.5" : "h-8 w-11 px-1",
      )}
    >
      <Image
        src={src}
        alt={alt}
        width={icono ? 64 : 120}
        height={icono ? 64 : 42}
        className={
          icono ? "size-full object-contain" : "h-auto w-full object-contain"
        }
      />
    </span>
  );
}

function IconoMetodo({ nombre }: { nombre: string }) {
  const logo = logosMetodo[nombre.trim().toLowerCase()];
  if (logo) {
    return <LogoMarca src={logo.src} alt={nombre} icono={logo.icono} />;
  }
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-700">
      <Bank size={15} aria-hidden="true" />
    </span>
  );
}

function AvatarTitular({ nombre }: { nombre: string }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white dark:bg-zinc-700">
      {iniciales(nombre)}
    </span>
  );
}

function CargandoCuentas() {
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
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-5 w-14 rounded-full" />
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
              <TableHead className="pl-4">Titular</TableHead>
              <TableHead>Métodos</TableHead>
              <TableHead className="text-right">Cuentas activas</TableHead>
              <TableHead>Estado</TableHead>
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
                      <Skeleton className="h-3.5 w-36" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1.5">
                    <Skeleton className="h-5 w-14 rounded-full" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    <Skeleton className="h-4 w-8" />
                  </div>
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

function ErrorCuentas({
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
          No se pudieron cargar las cuentas de cobro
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

export default function CuentasCobroPage() {
  const { user } = useAuth();
  const puedeGestionar = esRolAdministrador(user?.rol);
  const [titulares, setTitulares] = useState<TitularCobro[]>();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [tab, setTab] = useState<TabCuenta>("todos");
  const [query, setQuery] = useState("");
  const [metodos, setMetodos] = useState<MetodoCobro[]>([]);
  const [edicion, setEdicion] = useState<TitularCobro>();
  const [errorGuardar, setErrorGuardar] = useState("");
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);

  useEffect(() => {
    if (!puedeGestionar) return;
    const controller = new AbortController();
    void consultarLiquidaciones<{ titulares: TitularCobro[]; metodos: MetodoCobro[] }>(
      ruta,
      "No se pudieron cargar las cuentas.",
      { signal: controller.signal },
    )
      .then(({ titulares, metodos }) => {
        if (controller.signal.aborted) return;
        setTitulares(titulares);
        setMetodos(metodos);
        setError("");
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            error instanceof Error
              ? error.message
              : "No se pudieron cargar las cuentas.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });
    return () => controller.abort();
  }, [puedeGestionar, intento]);

  function recargar() {
    setCargando(true);
    setError("");
    setIntento((actual) => actual + 1);
  }

  function editar(titular?: TitularCobro) {
    setErrorGuardar("");
    setEdicion(
      titular
        ? { ...titular, opciones: [...titular.opciones] }
        : { id: "", titular: "", tipos: [], opciones: [{ metodoId: "", banco: "" }] },
    );
  }

  function quitarOpcion(indice: number) {
    setEdicion(
      (actual) =>
        actual && {
          ...actual,
          opciones: actual.opciones.filter((_, k) => k !== indice),
        },
    );
  }

  function agregarOpcion() {
    setEdicion(
      (actual) =>
        actual && {
          ...actual,
          opciones: [...actual.opciones, { metodoId: "", banco: "" }],
        },
    );
  }

  function seleccionarMetodo(indice: number, metodoId: string) {
    setEdicion(
      (actual) =>
        actual && {
          ...actual,
          opciones: actual.opciones.map((opcion, k) =>
            k === indice ? { metodoId, banco: "" } : opcion,
          ),
        },
    );
  }

  function seleccionarBanco(indice: number, banco: string) {
    setEdicion(
      (actual) =>
        actual && {
          ...actual,
          opciones: actual.opciones.map((opcion, k) =>
            k === indice ? { ...opcion, banco } : opcion,
          ),
        },
    );
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edicion || enCurso.current) return;
    if (edicion.opciones.some((opcion) => !opcion.metodoId)) {
      setErrorGuardar("Selecciona un método de pago en cada opción de cobro.");
      return;
    }
    if (
      edicion.opciones.some(
        (opcion) =>
          metodos.find((metodo) => metodo.id === opcion.metodoId)
            ?.requiereBanco && !opcion.banco.trim(),
      )
    ) {
      setErrorGuardar("Ingresa el banco para los métodos que lo requieren.");
      return;
    }
    enCurso.current = true;
    setGuardando(true);
    setErrorGuardar("");

    try {
      const { titular } = await consultarLiquidaciones<{
        titular: TitularCobro;
      }>(ruta, "No se pudo guardar el titular.", {
        method: edicion.id ? "PATCH" : "POST",
        body: JSON.stringify(edicion),
      });
      setTitulares((actuales) =>
        [
          ...(actuales ?? []).filter((item) => item.id !== titular.id),
          titular,
        ].sort((a, b) => a.titular.localeCompare(b.titular, "es")),
      );
      setEdicion(undefined);
      toast.success(edicion.id ? "Cuentas actualizadas" : "Titular agregado");
    } catch (error) {
      setErrorGuardar(
        error instanceof Error
          ? error.message
          : "No se pudo guardar el titular.",
      );
    } finally {
      setGuardando(false);
      enCurso.current = false;
    }
  }

  if (!puedeGestionar) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Solo los administradores pueden gestionar cuentas de cobro.
      </p>
    );
  }

  const lista = titulares ?? [];
  const totalTitulares = lista.length;
  const cuentasActivas = lista.reduce(
    (suma, titular) => suma + titular.opciones.length,
    0,
  );
  const conBilletera = lista.filter((titular) =>
    titular.opciones.some((opcion) => !opcion.banco),
  ).length;
  const conBanco = lista.filter((titular) =>
    titular.opciones.some((opcion) => Boolean(opcion.banco)),
  ).length;

  const valorResumen = (valor: number) =>
    titulares ? valor.toString() : error ? "—" : "…";

  const resumen = [
    {
      label: "Titulares",
      value: valorResumen(totalTitulares),
      icon: <Users size={16} />,
    },
    {
      label: "Cuentas activas",
      value: valorResumen(cuentasActivas),
      icon: <Wallet size={16} />,
    },
    {
      label: "Otros métodos",
      value: valorResumen(conBilletera),
      icon: <MoneyRecive size={16} />,
    },
    {
      label: "Con banco",
      value: valorResumen(conBanco),
      icon: <Building size={16} />,
    },
  ];

  const tabs: { id: TabCuenta; label: string; count: number }[] = [
    { id: "todos", label: "Todos", count: totalTitulares },
    ...[...new Set(lista.flatMap((titular) => titular.tipos))].sort().map((tipo) => ({
      id: `opcion:${tipo}`,
      label: tipo,
      count: lista.filter((titular) => titular.tipos.includes(tipo)).length,
    })),
  ];

  const consulta = query.trim().toLowerCase();
  const filtrados = lista
    .filter((titular) => tab === "todos" || titular.tipos.includes(tab.slice("opcion:".length)))
    .filter(
      (titular) =>
        !consulta ||
        titular.titular.toLowerCase().includes(consulta) ||
        titular.tipos.some((tipo) => tipo.toLowerCase().includes(consulta)),
    );

  const cargandoInicial = cargando && !titulares;

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      <Card className={cn(panel, "gap-0 py-0")}>
        <div className="grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-2 px-4 py-3 text-sm font-medium">
            <Bank size={16} />
            Cuentas de cobro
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
                  {titulares ? item.count : "·"}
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
                placeholder="Buscar titular"
                aria-label="Buscar titular"
                className="h-10 rounded-full border-transparent bg-muted/70 pl-10 sm:h-8 sm:rounded-md sm:border-input sm:bg-transparent sm:pl-8"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={recargar}
              disabled={cargando}
              aria-label="Recargar cuentas"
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
              onClick={() => editar()}
              disabled={!titulares || cargando}
              aria-label="Nuevo titular"
              className="h-10 w-10 shrink-0 rounded-full p-0 sm:h-8 sm:w-auto sm:rounded-md sm:px-3"
            >
              <Plus size={16} data-icon="inline-start" />
              <span className="hidden sm:inline">Nuevo titular</span>
            </Button>
          </div>
        </div>

        {error && titulares && (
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
            <CargandoCuentas />
          ) : error && !titulares ? (
            <ErrorCuentas mensaje={error} onReintentar={recargar} />
          ) : (
            <>
              <div className="divide-y sm:hidden">
                {filtrados.map((titular) => {
                  const activo = titular.opciones.length > 0;
                  return (
                    <div
                      key={titular.id}
                      className="flex items-start gap-3 px-4 py-3.5"
                    >
                      <AvatarTitular nombre={titular.titular} />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold">
                            {titular.titular}
                          </p>
                        </div>
                        <p className="truncate text-[13px] text-muted-foreground">
                          Titular #{titular.id}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {activo ? (
                            titular.tipos.map((tipo) => (
                              <span
                                key={tipo}
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[11px] font-medium",
                                  tipoStyles[tipo],
                                )}
                              >
                                {tipo}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              Sin cuentas activas
                            </span>
                          )}
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-medium",
                              estadoStyles[activo ? "Activo" : "Inactivo"],
                            )}
                          >
                            {activo ? "Activo" : "Inactivo"}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 py-1">
                          <span className="text-[11px] text-muted-foreground">
                            Cuentas activas
                          </span>
                          <span className="text-xs font-semibold tabular-nums">
                            {titular.opciones.length}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => editar(titular)}
                            aria-label={`Editar ${titular.titular}`}
                            className="h-8 flex-1"
                          >
                            <Edit size={14} />
                            Editar
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filtrados.length === 0 && (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {lista.length === 0
                      ? "Aún no hay titulares de cuentas de cobro."
                      : "No se encontraron titulares con esos filtros."}
                  </p>
                )}
              </div>

              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Titular</TableHead>
                      <TableHead>Métodos</TableHead>
                      <TableHead className="text-right">
                        Cuentas activas
                      </TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="w-10 pr-4">
                        <span className="sr-only">Acciones</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtrados.map((titular) => {
                      const activo = titular.opciones.length > 0;
                      return (
                        <TableRow key={titular.id}>
                          <TableCell className="pl-4">
                            <div className="flex items-center gap-3">
                              <AvatarTitular nombre={titular.titular} />
                              <div className="min-w-0">
                                <p className="font-medium">
                                  <span className="block truncate">
                                    {titular.titular}
                                  </span>
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  Titular #{titular.id}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {activo ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {titular.tipos.map((tipo) => (
                                  <span
                                    key={tipo}
                                    className={cn(
                                      "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                                      tipoStyles[tipo],
                                    )}
                                  >
                                    {tipo}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Sin cuentas activas
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            {titular.opciones.length}
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                                estadoStyles[activo ? "Activo" : "Inactivo"],
                              )}
                            >
                              {activo ? "Activo" : "Inactivo"}
                            </span>
                          </TableCell>
                          <TableCell className="w-10 pr-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Acciones para ${titular.titular}`}
                                >
                                  <MoreH size={16} weight="Filled" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuLabel className="truncate">
                                  {titular.titular}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onSelect={() => editar(titular)}
                                >
                                  <Edit size={16} />
                                  Editar cuentas
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}

                    {filtrados.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          {lista.length === 0
                            ? "Aún no hay titulares de cuentas de cobro."
                            : "No se encontraron titulares con esos filtros."}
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
        open={!!edicion}
        onOpenChange={(open) => {
          if (!open && !enCurso.current) setEdicion(undefined);
        }}
      >
        {edicion && (
          <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg" showCloseButton={!guardando}>
            <DialogHeader>
              <DialogTitle>
                {edicion.id ? "Editar titular" : "Nuevo titular"}
              </DialogTitle>
              <DialogDescription>
                Selecciona los métodos de las cuentas y agrega el banco para transferencias.
              </DialogDescription>
            </DialogHeader>
            <form className="space-y-4" onSubmit={guardar}>
              <fieldset disabled={guardando} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cuenta-titular">Nombre del titular</Label>
                  <Input
                    id="cuenta-titular"
                    required
                    maxLength={120}
                    value={edicion.titular}
                    onChange={(event) =>
                      setEdicion({ ...edicion, titular: event.target.value })
                    }
                  />
                </div>
                <fieldset className="space-y-2.5">
                  <legend className="text-sm font-medium">
                    Opciones de cobro
                  </legend>
                  {metodos.length === 0 ? (
                    <p className="rounded-xl bg-muted/50 px-3 py-3 text-xs text-muted-foreground">
                      No hay métodos de pago activos. Crea o activa métodos en{" "}
                      <Link
                        href="/dashboard/metodos-pago"
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Métodos de pago
                      </Link>
                      .
                    </p>
                  ) : (
                    <>
                      {edicion.opciones.length === 0 && (
                        <p className="rounded-xl bg-muted/50 px-3 py-4 text-center text-xs text-muted-foreground">
                          Agrega al menos una opción de cobro para este titular.
                        </p>
                      )}

                      {edicion.opciones.map((opcion, indice) => {
                        const metodo = metodos.find(
                          (item) => item.id === opcion.metodoId,
                        );
                        return (
                          <div
                            key={indice}
                            className="space-y-3 rounded-2xl bg-muted/40 p-3.5 dark:bg-white/[0.04]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-muted-foreground">
                                Opción {indice + 1}
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                disabled={guardando}
                                onClick={() => quitarOpcion(indice)}
                                aria-label={`Quitar opción ${indice + 1}`}
                                title="Quitar opción"
                                className="-mr-1 text-muted-foreground hover:text-destructive"
                              >
                                <Trash size={15} />
                              </Button>
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs text-muted-foreground">
                                Método de pago
                              </Label>
                              <div className="flex flex-wrap gap-2">
                                {metodos.map((item) => {
                                  const activo = opcion.metodoId === item.id;
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      disabled={guardando}
                                      aria-pressed={activo}
                                      onClick={() =>
                                        seleccionarMetodo(indice, item.id)
                                      }
                                      className={cn(
                                        "flex max-w-full items-center gap-2 rounded-xl bg-background px-2.5 py-2 text-left text-sm font-medium transition-colors outline-none hover:bg-background/70 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                                        activo &&
                                          "bg-blue-500/10 text-blue-700 ring-1 ring-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300",
                                      )}
                                    >
                                      <IconoMetodo nombre={item.nombre} />
                                      <span className="min-w-0 truncate">
                                        {item.nombre}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {metodo?.requiereBanco && (
                              <div className="space-y-2.5 rounded-xl bg-background p-3">
                                <div className="flex flex-wrap gap-2">
                                  {bancosSugeridos.map((banco) => {
                                    const activo =
                                      opcion.banco.trim().toLowerCase() ===
                                      banco.nombre.toLowerCase();
                                    return (
                                      <button
                                        key={banco.nombre}
                                        type="button"
                                        disabled={guardando}
                                        aria-pressed={activo}
                                        onClick={() =>
                                          seleccionarBanco(indice, banco.nombre)
                                        }
                                        className={cn(
                                          "flex items-center gap-2 rounded-xl px-2 py-1.5 text-xs font-medium transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                                          activo &&
                                            "bg-blue-500/10 text-blue-700 ring-1 ring-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300",
                                        )}
                                      >
                                        <LogoMarca
                                          src={banco.src}
                                          alt={banco.nombre}
                                          icono={banco.icono}
                                        />
                                        {banco.nombre}
                                      </button>
                                    );
                                  })}
                                </div>
                                <div className="space-y-1.5">
                                  <Label
                                    htmlFor={`banco-${indice}`}
                                    className="text-xs text-muted-foreground"
                                  >
                                    Banco
                                  </Label>
                                  <Input
                                    id={`banco-${indice}`}
                                    maxLength={80}
                                    value={opcion.banco}
                                    placeholder="Escribe el banco o elige uno arriba"
                                    disabled={guardando}
                                    onChange={(event) =>
                                      seleccionarBanco(
                                        indice,
                                        event.target.value,
                                      )
                                    }
                                    className="h-9 bg-background"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!metodos.length || guardando}
                        onClick={agregarOpcion}
                        className="w-full gap-1.5 border-dashed"
                      >
                        <Plus size={15} />
                        Agregar opción
                      </Button>
                    </>
                  )}
                </fieldset>
              </fieldset>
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
                  onClick={() => setEdicion(undefined)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={
                    guardando ||
                    (!edicion.id && edicion.opciones.length === 0)
                  }
                >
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
