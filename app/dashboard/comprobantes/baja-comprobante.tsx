"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { AlertTriangle, BillX } from "reicon-react";
import { Button } from "@/components/ui/button";
import { SolicitarBajaDialog } from "@/components/solicitar-baja-dialog";
import { descargarConstanciaBaja } from "@/lib/facturacion-store";
import type {
  AmbienteFacturacion,
  BajaComprobante,
  ComprobanteBeta,
  TipoBajaComprobante,
} from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { cn } from "@/lib/utils";

const cerradas = ["ACEPTADO", "OBSERVADO", "RECHAZADO", "NO_ELEGIBLE"];
const fechaBaja = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});

function formatearFecha(valor?: string | null) {
  if (!valor) return null;
  let texto = String(valor).trim();
  if (!texto) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    texto += "T12:00:00-05:00";
  } else if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(texto)) {
    texto = texto.replace(" ", "T") + "-05:00";
  }
  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? null : fechaBaja.format(fecha);
}

const tonos = {
  sky: "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  amber: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  emerald:
    "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  rose: "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
  zinc: "bg-zinc-500/10 text-zinc-700 dark:bg-zinc-500/15 dark:text-zinc-300",
} as const;

const estadosBaja: Record<string, { etiqueta: string; tono: keyof typeof tonos }> = {
  PENDIENTE_ENVIO: { etiqueta: "Pendiente de envío", tono: "sky" },
  PREPARACION: { etiqueta: "Envío por verificar", tono: "sky" },
  ENVIANDO: { etiqueta: "Enviando a SUNAT", tono: "sky" },
  PENDIENTE_CDR: { etiqueta: "Pendiente de respuesta de SUNAT", tono: "amber" },
  POR_VERIFICAR: { etiqueta: "Envío por verificar", tono: "amber" },
  ACEPTADO: { etiqueta: "Baja aceptada", tono: "emerald" },
  OBSERVADO: { etiqueta: "Baja aceptada con observaciones", tono: "amber" },
  RECHAZADO: { etiqueta: "Baja rechazada", tono: "rose" },
  NO_ELEGIBLE: { etiqueta: "Baja no enviada", tono: "zinc" },
};

function infoBaja(estado: string) {
  const conocida = estadosBaja[estado];
  if (conocida) return conocida;
  const texto = estado.replaceAll("_", " ").toLowerCase();
  return {
    etiqueta: texto.charAt(0).toUpperCase() + texto.slice(1),
    tono: "zinc" as const,
  };
}

export function BajaComprobantePanel({
  comprobante,
  ambiente,
  onCambio,
}: {
  comprobante: ComprobanteBeta;
  ambiente: AmbienteFacturacion | null;
  onCambio: (comprobante: ComprobanteBeta) => void;
}) {
  const [bajas, setBajas] = useState<BajaComprobante[]>([]);
  const [puedeSolicitar, setPuedeSolicitar] = useState(false);
  const [tipoBaja, setTipoBaja] = useState<TipoBajaComprobante | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const ruta = `/api/facturacion/baja?comprobante=${comprobante.id}`;
  const pendiente = bajas.find((baja) => !cerradas.includes(baja.estado));
  const siguiendo = Boolean(pendiente);
  const elegible =
    puedeSolicitar &&
    !pendiente &&
    ["ACEPTADO", "OBSERVADO"].includes(comprobante.estado) &&
    comprobante.archivos.xml &&
    comprobante.archivos.cdr;

  const actualizarComprobante = useEffectEvent(
    (actual: ComprobanteBeta | null) => {
      if (actual && actual.estado !== comprobante.estado) onCambio(actual);
    },
  );

  useEffect(() => {
    const control = new AbortController();
    let consultando = false;
    async function cargar() {
      if (consultando) return;
      consultando = true;
      try {
        const respuesta = await consultarLiquidaciones<{
          bajas: BajaComprobante[];
          puedeSolicitar: boolean;
          comprobante: ComprobanteBeta | null;
        }>(ruta, "No se pudo cargar el historial de bajas.", {
          signal: control.signal,
        });
        if (control.signal.aborted) return;
        setBajas(respuesta.bajas);
        setPuedeSolicitar(respuesta.puedeSolicitar);
        actualizarComprobante(respuesta.comprobante);
      } catch (fallo) {
        if (!control.signal.aborted) setError((fallo as Error).message);
      } finally {
        consultando = false;
      }
    }
    void cargar();
    const intervalo = siguiendo
      ? window.setInterval(() => {
          if (!document.hidden) void cargar();
        }, 15000)
      : undefined;
    return () => {
      window.clearInterval(intervalo);
      control.abort();
    };
  }, [ruta, siguiendo]);

  async function consultar(baja: string) {
    setOcupado(true);
    setError("");
    try {
      const respuesta = await consultarLiquidaciones<{
        bajas: BajaComprobante[];
        comprobante: ComprobanteBeta;
      }>(ruta, "No se pudo tramitar la baja.", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "consultar", baja, ambiente }),
      });
      setBajas(respuesta.bajas);
      onCambio(respuesta.comprobante);
    } catch (fallo) {
      setError(
        fallo instanceof Error
          ? fallo.message
          : "No se pudo tramitar la baja.",
      );
    } finally {
      setOcupado(false);
    }
  }

  if (!elegible && !bajas.length && !error) return null;

  return (
    <section className="space-y-4 overflow-hidden rounded-2xl bg-[#f6f8f7] p-5 ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
          <BillX size={17} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-medium">Historial de bajas</h2>
          <p className="text-xs text-muted-foreground">
            Comunicaciones de baja enviadas a SUNAT
          </p>
        </div>
        {bajas.length > 0 && (
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            {bajas.length} {bajas.length === 1 ? "baja" : "bajas"}
          </span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive"
        >
          <AlertTriangle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p className="min-w-0 flex-1 break-words">{error}</p>
        </div>
      )}

      {bajas.map((baja) => {
        const info = infoBaja(baja.estado);
        const fecha = formatearFecha(baja.creadoEn);
        return (
          <div
            key={baja.id}
            className="space-y-2.5 rounded-xl border bg-background/60 p-3.5 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                  tonos[info.tono],
                )}
              >
                {info.etiqueta}
              </span>
              {fecha && (
                <time
                  dateTime={baja.creadoEn}
                  className="text-[11px] text-muted-foreground"
                >
                  {fecha}
                </time>
              )}
            </div>

            {baja.estado === "PENDIENTE_ENVIO" && (
              <p className="text-xs text-muted-foreground">
                Puedes cerrar esta ventana. La campana te avisará cuando SUNAT
                confirme el resultado.
              </p>
            )}

            <p className="text-sm break-words whitespace-pre-wrap">
              {baja.motivo}
            </p>
            <p className="text-xs text-muted-foreground">
              {baja.tipoBaja === "CANCELACION" ? "Baja por cancelación" : "Baja por corrección"}
            </p>

            {(baja.lote || baja.ticket) && (
              <p className="text-[11px] text-muted-foreground">
                {[
                  baja.lote && `Lote ${baja.lote}`,
                  baja.ticket && `Ticket ${baja.ticket}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}

            {baja.mensaje && (
              <p className="text-xs leading-relaxed break-words text-muted-foreground">
                {baja.mensaje}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {(["xml", "cdr"] as const)
                .filter((tipo) =>
                  tipo === "xml" ? baja.tieneXml : baja.tieneCdr,
                )
                .map((tipo) => (
                  <Button
                    key={tipo}
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg text-xs"
                    onClick={() => {
                      void descargarConstanciaBaja(
                        comprobante.id,
                        baja.id,
                        tipo,
                      ).catch((fallo: Error) => setError(fallo.message));
                    }}
                  >
                    {tipo === "xml" ? "XML de baja" : "CDR de baja"}
                  </Button>
                ))}
              {puedeSolicitar &&
                baja.id === pendiente?.id &&
                baja.estado !== "PENDIENTE_ENVIO" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={ocupado || !ambiente}
                    className="h-8 rounded-lg text-xs"
                    onClick={() => void consultar(baja.id)}
                  >
                    Consultar baja
                  </Button>
                )}
            </div>
          </div>
        );
      })}

      {elegible && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="destructive" onClick={() => setTipoBaja("CANCELACION")}>
            Dar de baja por cancelación
          </Button>
          <Button size="sm" variant="outline" onClick={() => setTipoBaja("CORRECCION")}>
            Dar de baja por corrección
          </Button>
        </div>
      )}

      {tipoBaja && (
        <SolicitarBajaDialog
          key={tipoBaja}
          comprobanteId={comprobante.id}
          tipoBaja={tipoBaja}
          onCerrar={() => setTipoBaja(null)}
          onEncolada={(resultado) => {
            setBajas(resultado.bajas);
            onCambio(resultado.comprobante);
          }}
        />
      )}
    </section>
  );
}
