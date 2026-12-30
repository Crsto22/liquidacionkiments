"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { NuevoClienteDialog } from "@/components/nuevo-cliente-dialog";
import { EditorFacturacionCliente } from "@/components/facturacion-cliente";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { AmbienteFacturacion, ComprobanteBeta, TipoComprobante } from "@/lib/facturacion-types";
import { etiquetaAmbienteFacturacion, numeroComprobante } from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import type { Cliente, Pedido } from "@/lib/pedidos-types";

const dinero = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });

export function EmitirComprobanteDialog({ pedidos, ambiente, onCerrar, onEmitido }: {
  pedidos: Pedido[];
  ambiente: AmbienteFacturacion;
  onCerrar: () => void;
  onEmitido: () => void;
}) {
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [errorClientes, setErrorClientes] = useState("");
  const [clienteId, setClienteId] = useState(() => pedidos.find((pedido) => pedido.clienteId)?.clienteId ?? "");
  const [busqueda, setBusqueda] = useState("");
  const [seleccionando, setSeleccionando] = useState(false);
  const [nuevo, setNuevo] = useState(false);
  const [editar, setEditar] = useState(false);
  const [tipo, setTipo] = useState<TipoComprobante>("BOLETA");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<ComprobanteBeta | null>(null);
  const total = pedidos.reduce((suma, pedido) => suma + Math.round(pedido.total * 100), 0) / 100;
  const cliente = clientes?.find((ficha) => ficha.id === clienteId);
  const datos = cliente?.facturacion;
  const identificada = Boolean(datos && datos.documento !== "SIN_DOC");
  const fichasDistintas = new Set(pedidos.map((pedido) => pedido.clienteId ?? (clienteId || null))).size > 1;
  const motivo = fichasDistintas ? "Emite por separado los pedidos que queden en fichas distintas."
    : tipo === "FACTURA" && (datos?.documento !== "RUC" || !datos.direccion.trim())
      ? "Selecciona un cliente con RUC, razón social y dirección."
      : tipo === "BOLETA" && total > 700 && !identificada ? "Elige un cliente identificado para esta boleta mayor a S/ 700." : "";
  const filtro = busqueda.trim().toLowerCase();
  const opciones = clientes?.filter((ficha) => [
    ficha.nombre, ficha.facturacion?.nombre, ficha.facturacion?.numero, ...(ficha.codigos ?? []),
  ].some((dato) => dato?.toLowerCase().includes(filtro))).slice(0, 20) ?? [];

  useEffect(() => {
    const control = new AbortController();
    void consultarLiquidaciones<{ clientes: Cliente[] }>("/api/clientes", "No se pudieron cargar las fichas.", {
      signal: control.signal,
    }).then(({ clientes }) => {
      if (!control.signal.aborted) setClientes((actual) => [...new Map(
        [...clientes, ...(actual ?? [])].map((ficha) => [ficha.id, ficha]),
      ).values()]);
    }).catch((fallo: Error) => {
      if (!control.signal.aborted) { setErrorClientes(fallo.message); setClientes((actual) => actual ?? []); }
    });
    return () => control.abort();
  }, []);

  function elegir(id: string) {
    setClienteId(id);
    setSeleccionando(false);
    setBusqueda("");
    setError("");
    setEditar(false);
  }

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open && !enviando && !nuevo) onCerrar(); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{pedidos.some((pedido) => pedido.comprobanteDadoDeBaja) ? "Emitir reemplazo" : "Emitir comprobante"}</DialogTitle>
            <DialogDescription>{etiquetaAmbienteFacturacion(ambiente)}</DialogDescription>
          </DialogHeader>
          <ul className="max-h-40 divide-y overflow-auto border-y text-sm">
            {pedidos.map((pedido) => (
              <li key={pedido.id} className="flex justify-between gap-3 py-2">
                <span>{pedido.codigo} · {pedido.conjunto}</span>
                <span>{dinero.format(pedido.total)}</span>
              </li>
            ))}
          </ul>
          <p className="text-right font-semibold">Total {dinero.format(total)}</p>
          {resultado && (
            <div className="rounded-md border p-3 text-sm" role="status">
              <Link className="font-semibold underline" href={`/dashboard/comprobantes/${resultado.id}`}>
                {numeroComprobante(resultado.serie, resultado.correlativo)}
              </Link>
              {["PENDIENTE_ENVIO", "PENDIENTE"].includes(resultado.estado) ? (
                <>
                  <p className="font-medium">Pendiente de envío</p>
                  <p className="text-muted-foreground">Puedes cerrar esta ventana. La campana te avisará cuando SUNAT confirme el resultado.</p>
                </>
              ) : <p>{resultado.estado.replaceAll("_", " ")}</p>}
              {resultado.mensaje && <p>{resultado.mensaje}</p>}
            </div>
          )}
          {!resultado && (
            <div className="grid gap-3">
              <label className="grid gap-1 text-sm">
                Comprobante
                <select className="h-9 rounded-md border bg-background px-2" value={tipo} disabled={enviando}
                  onChange={(e) => { setTipo(e.target.value === "FACTURA" ? "FACTURA" : "BOLETA"); setError(""); }}>
                  <option value="BOLETA">Boleta · B102</option>
                  <option value="FACTURA">Factura · F102</option>
                </select>
              </label>
              <div className="space-y-2 rounded-md border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Cliente del comprobante</p>
                    <p className="break-words font-medium">{cliente?.nombre ?? (!clientes && clienteId ? "Cargando ficha…" :
                      tipo === "BOLETA" ? "Consumidor final" : "Elige un cliente")}</p>
                    {identificada && datos && <p className="text-xs text-muted-foreground">{datos.documento} {datos.numero} · {datos.nombre}</p>}
                    {cliente && !identificada && tipo === "BOLETA" && <p className="text-xs text-muted-foreground">Boleta a consumidor final</p>}
                  </div>
                  <Button type="button" variant="outline" size="sm" disabled={enviando}
                    onClick={() => setSeleccionando(!seleccionando)}>
                    {seleccionando ? "Cerrar búsqueda" : "Elegir cliente"}
                  </Button>
                </div>
                {seleccionando && (
                  <div className="grid gap-2">
                    <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar cliente"
                      placeholder="Buscar nombre, documento o código" />
                    <div className="max-h-44 space-y-1 overflow-auto">
                      {tipo === "BOLETA" && <Button variant="ghost" className="w-full justify-start" onClick={() => elegir("")}>Consumidor final</Button>}
                      {opciones.map((ficha) => (
                        <Button key={ficha.id} variant="ghost" className="h-auto w-full justify-start whitespace-normal text-left" onClick={() => elegir(ficha.id)}>
                          {ficha.nombre} · {ficha.facturacion?.numero || (ficha.origen === "LIVE" ? "Live" : "Sin documento")} · #{ficha.id}
                        </Button>
                      ))}
                      {clientes && opciones.length === 0 && <p className="p-2 text-muted-foreground">No se encontraron clientes.</p>}
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={enviando} onClick={() => setNuevo(true)}>Nuevo cliente</Button>
                  {cliente && <Button type="button" variant="ghost" size="sm" disabled={enviando} onClick={() => setEditar(!editar)}>
                    {editar ? "Cerrar datos fiscales" : "Editar datos fiscales"}
                  </Button>}
                </div>
              </div>
              {editar && cliente && (
                <EditorFacturacionCliente key={cliente.id} id={cliente.id} nombre={cliente.nombre}
                  onGuardado={(facturacion) => {
                    setClientes((actual) => actual?.map((ficha) => ficha.id === cliente.id ? { ...ficha, facturacion } : ficha) ?? []);
                    setEditar(false);
                  }} />
              )}
              {errorClientes && <p role="alert" className="text-sm text-muted-foreground">{errorClientes}</p>}
              {motivo && <p className="text-sm text-muted-foreground">{motivo}</p>}
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {!resultado && (
            <Button disabled={enviando || !clientes || Boolean(motivo) || editar}
              onClick={async () => {
                setEnviando(true);
                setError("");
                try {
                  const respuesta = await consultarLiquidaciones<{ comprobante: ComprobanteBeta }>(
                    "/api/facturacion", "No se pudo emitir el comprobante.",
                    { method: "POST", headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        ambiente, tipo, clienteId: clienteId || null, pedidoIds: pedidos.map((pedido) => pedido.id),
                        reemplaza: pedidos.flatMap((pedido) =>
                          pedido.comprobanteDadoDeBaja && pedido.comprobanteId ? [pedido.comprobanteId] : []),
                      }) },
                  );
                  setResultado(respuesta.comprobante);
                  onEmitido();
                } catch (fallo) {
                  setError((fallo as Error).message);
                } finally {
                  setEnviando(false);
                }
              }}>
              {enviando ? "Guardando comprobante…" :
                ambiente === "BETA" ? "Emitir en BETA" : "Emitir en producción"}
            </Button>
          )}
        </DialogContent>
      </Dialog>
      {nuevo && <NuevoClienteDialog soloRuc={tipo === "FACTURA"} onCerrar={() => setNuevo(false)} onCreado={(ficha) => {
        setClientes((actual) => [ficha, ...(actual ?? [])]);
        elegir(ficha.id);
        setNuevo(false);
      }} />}
    </>
  );
}
