"use client";

import { useState } from "react";
import { useFormularioPedido } from "@/components/formulario-pedido";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function NuevoPedidoDialog({
  onCerrar,
  onRegistrado,
}: {
  onCerrar: () => void;
  onRegistrado: () => void;
}) {
  const [codigo, setCodigo] = useState("");
  const { formulario, ajustes, guardandoPedido } = useFormularioPedido({
    codigo,
    onCodigoChange: setCodigo,
    onRegistrado,
    mostrarTitulo: false,
    mostrarCabecera: false,
  });

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto && !guardandoPedido) onCerrar(); }}>
      <DialogContent
        className="max-h-[90svh] gap-0 overflow-y-auto overscroll-contain p-0 sm:max-w-md"
        showCloseButton={!guardandoPedido}
      >
        <DialogHeader className="px-4 pt-4 pr-20">
          <DialogTitle>Nuevo pedido</DialogTitle>
        </DialogHeader>
        <div className="absolute top-2 right-12">
          {ajustes}
        </div>
        {formulario}
      </DialogContent>
    </Dialog>
  );
}
