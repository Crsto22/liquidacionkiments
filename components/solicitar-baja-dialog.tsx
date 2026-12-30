"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { BajaComprobante, ComprobanteBeta, TipoBajaComprobante, VistaBajaComprobante } from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { toast } from "@/lib/toast";

export function SolicitarBajaDialog({ comprobanteId, tipoBaja, onCerrar, onEncolada }: {
  comprobanteId: string;
  tipoBaja: TipoBajaComprobante;
  onCerrar: () => void;
  onEncolada: (resultado: { bajas: BajaComprobante[]; comprobante: ComprobanteBeta }, vista: VistaBajaComprobante) => void;
}) {
  const [vista, setVista] = useState<VistaBajaComprobante | null>(null);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const ruta = `/api/facturacion/baja?comprobante=${comprobanteId}`;
  const cancelarVenta = tipoBaja === "CANCELACION";

  useEffect(() => {
    const control = new AbortController();
    void consultarLiquidaciones<VistaBajaComprobante>(`${ruta}&vista`, "No se pudo cargar el comprobante.", {
      signal: control.signal,
    }).then((datos) => {
      if (!control.signal.aborted) setVista(datos);
    }).catch((fallo: Error) => {
      if (!control.signal.aborted) setError(fallo.message);
    });
    return () => control.abort();
  }, [ruta]);

  async function solicitar() {
    if (enCurso.current || !vista || vista.impedimento || motivo.trim().length < 5 ||
      (cancelarVenta && vista.pedidos.length === 0)) return;
    enCurso.current = true;
    setOcupado(true);
    setError("");
    try {
      const resultado = await consultarLiquidaciones<{ bajas: BajaComprobante[]; comprobante: ComprobanteBeta }>(
        ruta, "No se pudo solicitar la baja.", {
          method: "POST",
          body: JSON.stringify({
            accion: "solicitar", motivo, tipoBaja, ambiente: vista.ambiente,
            pedidosConfirmados: vista.pedidos.map((pedido) => pedido.pedidoId),
          }),
        },
      );
      toast.success("Baja pendiente de envío", { description: "La campana te avisará cuando SUNAT confirme el resultado." });
      onEncolada(resultado, vista);
      onCerrar();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : "No se pudo solicitar la baja.");
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }

  const cantidad = vista?.pedidos.length ?? 0;
  const aviso = cancelarVenta
    ? cantidad === 1
      ? "Este pedido quedará anulado cuando SUNAT confirme la baja."
      : `Se anularán los ${cantidad} pedidos vinculados cuando SUNAT confirme la baja.`
    : "Los pedidos seguirán pagados y podrás emitir un reemplazo desde Pedidos.";

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto && !enCurso.current) onCerrar(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{cancelarVenta ? "Dar de baja por cancelación" : "Dar de baja por corrección"}</DialogTitle>
          <DialogDescription>
            {vista ? `Comprobante ${vista.numero}. ${aviso}` : error ? "Revisa el mensaje para continuar." : "Cargando comprobante…"}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(evento) => { evento.preventDefault(); void solicitar(); }}>
          {vista && cantidad > 0 && (
            <ul aria-label="Pedidos vinculados" className="max-h-40 divide-y overflow-auto rounded-lg border text-sm">
              {vista.pedidos.map((pedido) => (
                <li key={pedido.pedidoId} className="flex gap-2 px-3 py-2">
                  <span className="font-medium tabular-nums">{pedido.codigo}</span>
                  <span className="break-words text-muted-foreground">{pedido.descripcion}</span>
                </li>
              ))}
            </ul>
          )}
          {(vista?.impedimento || error) && <p role="alert" className="text-sm text-destructive">{vista?.impedimento || error}</p>}
          {vista && !vista.impedimento && (
            <>
              <label className="grid gap-1.5 text-sm font-medium">
                Motivo de la baja
                <Textarea value={motivo} required minLength={5} maxLength={255} disabled={ocupado}
                  onChange={(evento) => setMotivo(evento.target.value)} />
              </label>
              <p className="text-xs text-muted-foreground">Solo para comprobantes que aún no se otorgaron al cliente.</p>
            </>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={ocupado} onClick={onCerrar}>Volver</Button>
            <Button type="submit" variant="destructive" disabled={!vista || Boolean(vista.impedimento) ||
              motivo.trim().length < 5 || ocupado || (cancelarVenta && cantidad === 0)}>
              {ocupado ? "Guardando…" : "Solicitar baja"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
