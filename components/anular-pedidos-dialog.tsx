"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SolicitarBajaDialog } from "@/components/solicitar-baja-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePedidos } from "@/lib/pedidos-provider";
import { ErrorApiPedidos } from "@/lib/pedidos-store";
import type { Pedido } from "@/lib/pedidos-types";
import { toast } from "@/lib/toast";

export function sePuedeAnularPedido(pedido: Pedido) {
  return pedido.estado !== "Anulado" && (Boolean(comprobanteParaAnular(pedido)) ||
    pedido.estado === "Pendiente" || Boolean(pedido.grupoCobroId));
}

function comprobanteParaAnular(pedido: Pedido) {
  return pedido.comprobanteDadoDeBaja ? undefined : pedido.comprobanteId;
}

type AnularPedidosProps = {
  pedidos: Pedido[];
  onCerrar: () => void;
  onFinalizado?: (retirar: Set<string>) => void;
};

export function AnularPedidosDialog(props: AnularPedidosProps) {
  const { pedidos, onCerrar, onFinalizado } = props;
  const { recargar } = usePedidos();
  const comprobantes = new Set(pedidos.map(comprobanteParaAnular));
  const comprobante = pedidos.map(comprobanteParaAnular).find(Boolean);
  if (!comprobante) return <AnularReservasDialog {...props} />;
  if (comprobantes.size > 1) {
    return (
      <Dialog open onOpenChange={(abierto) => { if (!abierto) onCerrar(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revisa la selección</DialogTitle>
            <DialogDescription>
              Solicita la baja de un comprobante a la vez. Puedes anular por separado los pedidos sin comprobante vigente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter><Button onClick={onCerrar}>Volver</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <SolicitarBajaDialog
      key={comprobante}
      comprobanteId={comprobante}
      tipoBaja="CANCELACION"
      onCerrar={onCerrar}
      onEncolada={(_, vista) => {
        onFinalizado?.(new Set(vista.pedidos.map((pedido) => pedido.pedidoId)));
        void recargar();
      }}
    />
  );
}

function AnularReservasDialog({ pedidos, onCerrar, onFinalizado }: AnularPedidosProps) {
  const { anularPedidos } = usePedidos();
  const enCurso = useRef(false);
  const [guardando, setGuardando] = useState(false);
  const uno = pedidos.length === 1;

  async function confirmar() {
    if (enCurso.current || !pedidos.length) return;
    enCurso.current = true;
    setGuardando(true);
    try {
      const ids = pedidos.map((pedido) => pedido.id);
      const resultados = await anularPedidos(ids);
      const retirar = new Set<string>();
      let anulados = 0;
      let omitidos = 0;
      let errorReintento: string | undefined;

      resultados.forEach((resultado, index) => {
        if (resultado.status === "fulfilled") {
          anulados++;
          retirar.add(ids[index]);
        } else if (resultado.reason instanceof ErrorApiPedidos && [404, 409].includes(resultado.reason.status)) {
          omitidos++;
          retirar.add(ids[index]);
          if (resultado.reason.message.includes("baja del comprobante")) errorReintento ??= resultado.reason.message;
        } else if (resultado.reason instanceof Error) {
          errorReintento ??= resultado.reason.message;
        }
      });
      onFinalizado?.(retirar);
      onCerrar();

      const titulo = anulados === 1 ? "1 pedido anulado" : `${anulados} pedidos anulados`;
      if (anulados === ids.length) {
        toast.success(titulo);
      } else {
        const detalles = [];
        if (omitidos) detalles.push(omitidos === 1 ? "Un pedido dejó de estar disponible para anular."
          : `${omitidos} pedidos dejaron de estar disponibles para anular.`);
        if (errorReintento) detalles.push(errorReintento);
        else if (ids.length > anulados + omitidos) detalles.push("Puedes volver a intentar.");
        toast.warning(anulados ? titulo : "No se anuló ningún pedido", { description: detalles.join(" ") });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudieron anular los pedidos.");
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  return (
    <Dialog open={pedidos.length > 0} onOpenChange={(abierto) => { if (!abierto && !enCurso.current) onCerrar(); }}>
      <DialogContent showCloseButton={!guardando}>
        <DialogHeader>
          <DialogTitle>{uno ? `Anular pedido ${pedidos[0].codigo}` : `Anular ${pedidos.length} pedidos`}</DialogTitle>
          <DialogDescription>
            {uno ? "La reserva quedará anulada y se conservará en el historial."
              : "Las prendas seleccionadas quedarán anuladas y se conservarán en el historial."}
            {pedidos.some((pedido) => pedido.grupoCobroId) && " El saldo de cada grupo se recalculará con los abonos registrados."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={guardando} onClick={onCerrar}>Volver</Button>
          <Button variant="destructive" disabled={guardando} onClick={() => void confirmar()}>
            {guardando ? "Anulando…" : uno ? "Anular pedido" : "Anular pedidos"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
