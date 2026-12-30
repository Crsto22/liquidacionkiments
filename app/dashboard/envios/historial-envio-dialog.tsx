"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import type { EventoEnvio } from "@/lib/envios-types";

const fechaEnvio = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium", timeZone: "UTC",
});
const fechaRegistro = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima",
});

function fechaVisible(fecha: string | null) {
  return fecha ? fechaEnvio.format(new Date(fecha + "T00:00:00Z")) : "Sin fecha";
}

export function HistorialEnvioDialog({
  pedidoId, codigo, onClose,
}: {
  pedidoId: string;
  codigo: string;
  onClose: () => void;
}) {
  const [historial, setHistorial] = useState<EventoEnvio[]>();
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void consultarLiquidaciones<{ historial: EventoEnvio[] }>(
      "/api/envios?pedidoId=" + encodeURIComponent(pedidoId),
      "No se pudo cargar el historial del envío.",
      { signal: controller.signal },
    ).then(({ historial }) => {
      if (!controller.signal.aborted) setHistorial(historial);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "No se pudo cargar el historial.");
    });
    return () => controller.abort();
  }, [pedidoId, intento]);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Historial de programación</DialogTitle>
          <DialogDescription>Código {codigo}</DialogDescription>
        </DialogHeader>
        {error && (
          <div className="flex items-center justify-between gap-3">
            <p role="alert" className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" onClick={() => { setError(""); setIntento((i) => i + 1); }}>Reintentar</Button>
          </div>
        )}
        {!historial && !error && <p role="status" className="text-sm text-muted-foreground">Cargando historial…</p>}
        {historial && historial.length === 0 && <p className="text-sm text-muted-foreground">Este envío todavía no tiene movimientos de programación registrados.</p>}
        {historial && historial.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {historial.map((evento) => (
              <li key={evento.id} className="space-y-2 p-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <p className="font-medium">{evento.accion}</p>
                  <time dateTime={evento.registradoEn} className="text-xs text-muted-foreground">
                    {fechaRegistro.format(new Date(evento.registradoEn))}
                  </time>
                </div>
                <p className="break-words text-muted-foreground">{evento.usuario}</p>
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  {evento.accion !== "Programado" && (
                    <div>
                      <dt className="text-muted-foreground">Fecha anterior</dt>
                      <dd className="mt-0.5 font-medium">{fechaVisible(evento.fechaAnterior)}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-muted-foreground">{evento.accion === "Programado" ? "Fecha programada" : "Nueva fecha"}</dt>
                    <dd className="mt-0.5 font-medium">{fechaVisible(evento.fechaNueva)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
