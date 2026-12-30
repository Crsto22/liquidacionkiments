"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  BillX,
  Clock,
  Receipt5,
  ReceiptText,
  Refresh,
} from "reicon-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  AvisoSunat,
  AvisosSunat,
  EstadoAvisoSunat,
} from "@/lib/notificaciones-sunat-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { cn } from "@/lib/utils";

const estadoStyles: Record<
  EstadoAvisoSunat,
  { label: string; pill: string; icon: string }
> = {
  ACEPTADO: {
    label: "Aceptada",
    pill: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
    icon: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  },
  OBSERVADO: {
    label: "Observada",
    pill: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    icon: "bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  },
  RECHAZADO: {
    label: "Rechazada",
    pill: "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
    icon: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  },
};

const fecha = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Lima",
});
const ruta = "/api/notificaciones";

function CargandoAvisos() {
  return (
    <div className="space-y-1 p-1.5" aria-hidden="true">
      {[0, 1, 2].map((indice) => (
        <div
          key={indice}
          className="flex items-start gap-3 rounded-xl px-2.5 py-2.5"
        >
          <Skeleton className="size-9 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-4 w-16 rounded-full" />
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-2.5 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificacionesSunat() {
  const [datos, setDatos] = useState<AvisosSunat | null>(null);
  const [fallo, setFallo] = useState(false);

  const cargar = useCallback(async (signal?: AbortSignal) => {
    try {
      const avisos = await consultarLiquidaciones<AvisosSunat>(
        ruta,
        "No se pudieron cargar los avisos.",
        { signal },
      );
      if (!signal?.aborted) {
        setDatos(avisos);
        setFallo(false);
      }
    } catch {
      if (!signal?.aborted) setFallo(true);
    }
  }, []);

  useEffect(() => {
    const control = new AbortController();
    const actualizar = () => {
      void cargar(control.signal);
    };
    actualizar();
    const intervalo = window.setInterval(actualizar, 30000);
    window.addEventListener("focus", actualizar);
    return () => {
      control.abort();
      window.clearInterval(intervalo);
      window.removeEventListener("focus", actualizar);
    };
  }, [cargar]);

  async function marcar(aviso: AvisoSunat) {
    if (aviso.leido) return;
    try {
      await consultarLiquidaciones(ruta, "No se pudo marcar el aviso.", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: aviso.id }),
      });
      await cargar();
    } catch {
      setFallo(true);
    }
  }

  const sinLeer = datos?.sinLeer ?? 0;

  return (
    <DropdownMenu
      onOpenChange={(abierto) => {
        if (abierto) void cargar();
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative"
          title="Notificaciones"
          aria-label={
            sinLeer
              ? `Notificaciones, ${sinLeer} sin leer`
              : "Notificaciones"
          }
        >
          <Bell size={18} aria-hidden="true" />
          {sinLeer > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-background">
              {sinLeer > 99 ? "99+" : sinLeer}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[min(23rem,calc(100vw-1.5rem))] gap-0 overflow-hidden rounded-2xl p-0"
      >
        {fallo && (
          <div className="flex flex-col items-center gap-2.5 px-6 py-8 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle size={18} aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <p className="text-sm font-medium">
                No se pudieron cargar los avisos
              </p>
              <p className="text-xs text-muted-foreground">
                Revisa tu conexión e inténtalo de nuevo.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void cargar()}
            >
              <Refresh size={14} />
              Reintentar
            </Button>
          </div>
        )}

        {!fallo && !datos && <CargandoAvisos />}

        {!fallo && datos?.avisos.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Bell size={18} aria-hidden="true" />
            </span>
            <p className="text-sm font-medium">Sin notificaciones</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Aquí verás los avisos de tus comprobantes apenas lleguen.
            </p>
          </div>
        )}

        {!fallo && datos && datos.avisos.length > 0 && (
          <div className="max-h-[min(28rem,60vh)] overflow-y-auto p-1.5">
            {datos.avisos.map((aviso) => {
              const estilo = estadoStyles[aviso.estado];
              const Icono = aviso.tipo === "EMISION" ? Receipt5 : BillX;
              return (
                <DropdownMenuItem
                  key={aviso.id}
                  asChild
                  onSelect={() => void marcar(aviso)}
                >
                  <Link
                    href={`/dashboard/comprobantes/${aviso.comprobanteId}?aviso=${aviso.id}`}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl px-2.5 py-2.5 whitespace-normal",
                      !aviso.leido && "bg-blue-500/[0.04] dark:bg-blue-500/[0.08]",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
                        estilo.icon,
                      )}
                    >
                      <Icono size={17} weight="Filled" aria-hidden="true" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-start justify-between gap-2">
                        <span
                          className={cn(
                            "truncate text-sm",
                            aviso.leido ? "font-medium" : "font-semibold",
                          )}
                        >
                          {aviso.tipo === "EMISION" ? "Emisión" : "Baja"}{" "}
                          {aviso.numero}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap",
                            estilo.pill,
                          )}
                        >
                          {estilo.label}
                        </span>
                      </span>
                      {aviso.mensaje && (
                        <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {aviso.mensaje}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock size={11} aria-hidden="true" />
                        <time dateTime={aviso.creadoEn}>
                          {fecha.format(new Date(aviso.creadoEn))}
                        </time>
                      </span>
                    </span>
                    {!aviso.leido && (
                      <span
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-500"
                        aria-label="Sin leer"
                      />
                    )}
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </div>
        )}

        <div className="border-t p-1.5">
          <DropdownMenuItem asChild>
            <Link
              href="/dashboard/comprobantes"
              className="cursor-pointer justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground"
            >
              <ReceiptText size={14} aria-hidden="true" />
              Ver comprobantes
            </Link>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
