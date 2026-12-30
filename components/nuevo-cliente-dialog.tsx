"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { DocumentoCliente } from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import type { Cliente } from "@/lib/pedidos-types";

export function NuevoClienteDialog({ soloRuc = false, onCerrar, onCreado }: {
  soloRuc?: boolean;
  onCerrar: () => void;
  onCreado: (cliente: Cliente) => void;
}) {
  const [documento, setDocumento] = useState<DocumentoCliente>(soloRuc ? "RUC" : "SIN_DOC");
  const [numero, setNumero] = useState("");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [correo, setCorreo] = useState("");
  const [direccion, setDireccion] = useState("");
  const [ocupado, setOcupado] = useState<"buscar" | "guardar" | null>(null);
  const [error, setError] = useState("");
  const consultable = documento === "DNI" || documento === "RUC";
  const direccionObligatoria = documento === "RUC" && (soloRuc || !numero.startsWith("10"));
  const largo = documento === "DNI" ? 8 : documento === "RUC" ? 11 : 20;

  async function buscar() {
    if (!consultable || numero.length !== largo || ocupado) return;
    setOcupado("buscar");
    setError("");
    try {
      const resultado = await consultarLiquidaciones<{ nombre: string; direccion: string }>(
        `/api/clientes/documento?tipo=${documento}&numero=${encodeURIComponent(numero)}`, "No se pudo consultar el documento.",
      );
      setNombre(resultado.nombre);
      if (resultado.direccion) setDireccion(resultado.direccion);
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !ocupado) onCerrar(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nuevo cliente</DialogTitle>
          <DialogDescription>Completa los datos para registrar una ficha en Liquidaciones.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={async (event) => {
          event.preventDefault();
          if (ocupado) return;
          setOcupado("guardar");
          setError("");
          try {
            const { cliente } = await consultarLiquidaciones<{ cliente: Cliente }>("/api/clientes", "No se pudo registrar el cliente.", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ documento, numero, nombre, telefono, correo, direccion }),
            });
            onCreado(cliente);
          } catch (fallo) {
            setError((fallo as Error).message);
          } finally {
            setOcupado(null);
          }
        }}>
          <fieldset disabled={Boolean(ocupado)} className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm sm:col-span-2">
              {documento === "RUC" ? "Razón social" : "Nombre completo"}
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={200} required />
            </label>
            <label className="grid gap-1 text-sm">
              Tipo de documento
              <select className="h-9 rounded-md border bg-background px-2" value={documento}
                onChange={(e) => { setDocumento(e.target.value as DocumentoCliente); setNumero(""); setError(""); }}>
                {!soloRuc && <><option value="SIN_DOC">Sin documento</option><option value="DNI">DNI</option></>}
                <option value="RUC">RUC</option>
                {!soloRuc && <option value="CE">Carné de extranjería</option>}
              </select>
            </label>
            {documento !== "SIN_DOC" && (
              <div className="flex items-end gap-2">
                <label className="grid min-w-0 flex-1 gap-1 text-sm">
                  Nro. de documento
                  <Input value={numero} onChange={(e) => setNumero(consultable ? e.target.value.replace(/\D/g, "") : e.target.value.toUpperCase())}
                    required maxLength={largo} inputMode={consultable ? "numeric" : "text"}
                    pattern={consultable ? `[0-9]{${largo}}` : "[A-Za-z0-9]{6,20}"} />
                </label>
                {consultable && <Button type="button" variant="outline" disabled={numero.length !== largo} onClick={() => void buscar()}>
                  {ocupado === "buscar" ? "Buscando…" : "Buscar"}
                </Button>}
              </div>
            )}
            <label className="grid gap-1 text-sm">
              Teléfono
              <Input value={telefono} onChange={(e) => setTelefono(e.target.value.replace(/\D/g, ""))}
                maxLength={9} required inputMode="tel" pattern="[0-9]{9}" placeholder="987654321" />
            </label>
            <label className="grid gap-1 text-sm">
              Correo (opcional)
              <Input value={correo} onChange={(e) => setCorreo(e.target.value)} type="email" maxLength={254} />
            </label>
            <label className="grid gap-1 text-sm sm:col-span-2">
              Dirección{direccionObligatoria ? " (obligatoria)" : " (opcional)"}
              <textarea className="min-h-20 rounded-md border bg-background p-2" value={direccion} required={direccionObligatoria}
                onChange={(e) => setDireccion(e.target.value)} maxLength={250} />
            </label>
          </fieldset>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCerrar} disabled={Boolean(ocupado)}>Cancelar</Button>
            <Button disabled={Boolean(ocupado)}>{ocupado === "guardar" ? "Guardando…" : "Guardar cliente"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
