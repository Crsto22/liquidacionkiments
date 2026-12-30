"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { clienteParaVincular } from "@/lib/seleccion-cobro";
import { etiquetaCuenta, type CuentaCobro } from "@/lib/cuentas-cobro-types";
import { consultarLiquidaciones, ErrorApiPedidos } from "@/lib/pedidos-store";
import type { Pedido } from "@/lib/pedidos-types";
import type { DetalleCobro } from "@/lib/cobros-types";
import { toast } from "@/lib/toast";

const moneda = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
const dinero = (centimos: number) => moneda.format(centimos / 100);
const ruta = "/api/pedidos/cobros";
const nombres = { Abono: "Abono", Devolucion: "Devolución", Reversion: "Reversión" } as const;

type Props = {
  grupoId?: string;
  iniciarPago?: boolean;
  seleccion: Pedido[];
  pedidos: Pedido[];
  onClose: () => void;
  onGuardado: () => void;
};

export function AbonosDialog({ grupoId, iniciarPago, seleccion, pedidos, onClose, onGuardado }: Props) {
  const [cobro, setCobro] = useState<DetalleCobro>();
  const [errorLectura, setErrorLectura] = useState("");
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);
  const claves = useRef(new Map<string, string>());
  const [accion, setAccion] = useState<"abonar" | "devolver" | "agregar" | null>(!grupoId || iniciarPago ? "abonar" : null);
  const [reversion, setReversion] = useState<string>();
  const [agregar, setAgregar] = useState<string[]>([]);
  const [monto, setMonto] = useState("");
  const [metodo, setMetodo] = useState("");
  const [cuentaId, setCuentaId] = useState("");
  const [cuentas, setCuentas] = useState<CuentaCobro[]>();
  const [errorCuentas, setErrorCuentas] = useState("");
  const [intentoCuentas, setIntentoCuentas] = useState(0);
  const [referencia, setReferencia] = useState("");
  const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date());
  const [fecha, setFecha] = useState(hoy);

  useEffect(() => {
    if (!grupoId) return;
    const controller = new AbortController();
    void consultarLiquidaciones<{ cobro: DetalleCobro }>(
      ruta + "?grupo=" + encodeURIComponent(grupoId), "No se pudo cargar el grupo de cobro.",
      { signal: controller.signal },
    ).then(({ cobro }) => {
      if (!controller.signal.aborted) setCobro(cobro);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setErrorLectura(error instanceof Error ? error.message : "No se pudo cargar el grupo.");
    });
    return () => controller.abort();
  }, [grupoId, intento]);

  const prendas = cobro?.prendas ?? seleccion.map((pedido) => ({
    id: pedido.id, codigo: pedido.codigo, conjunto: pedido.conjunto,
    estado: pedido.estado, monto: Math.round(pedido.total * 100),
  }));
  const total = cobro?.total ?? prendas.reduce((suma, prenda) => suma + prenda.monto, 0);
  const porCobrar = cobro?.porCobrar ?? total;
  const aFavor = cobro?.aFavor ?? 0;
  const mostrandoPago = accion === "abonar" && porCobrar > 0;
  const mostrarFormulario = mostrandoPago || accion === "devolver";
  const metodosPago = [...new Set(cuentas?.map((cuenta) => cuenta.metodo))];
  const cuentasDelMetodo = cuentas?.filter((cuenta) => cuenta.metodo === metodo) ?? [];
  const cuentaSeleccionada = cuentasDelMetodo.some((cuenta) => cuenta.id === cuentaId);

  useEffect(() => {
    if (!mostrarFormulario) return;
    const controller = new AbortController();
    void consultarLiquidaciones<{ cuentas: CuentaCobro[] }>("/api/cuentas-cobro?activas=1", "No se pudieron cargar las cuentas.", {
      signal: controller.signal,
    }).then(({ cuentas }) => {
      if (!controller.signal.aborted) setCuentas(cuentas);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setErrorCuentas(error instanceof Error ? error.message : "No se pudieron cargar las cuentas.");
    });
    return () => controller.abort();
  }, [mostrarFormulario, intentoCuentas]);
  const clienteVinculo = cobro ? undefined : clienteParaVincular(seleccion);
  const candidatos = cobro?.clienteId && porCobrar > 0
    ? pedidos.filter((pedido) => pedido.clienteId === cobro.clienteId &&
      pedido.estado === "Pendiente" && !pedido.grupoCobroId)
    : [];
  const revertidos = new Set(cobro?.movimientos.map((movimiento) => movimiento.origen));

  function abrirAccion(siguiente: typeof accion) {
    setAccion(siguiente);
    setReversion(undefined);
    setAgregar([]);
    setMonto("");
    setMetodo("");
    reiniciarCuentas();
    setReferencia("");
    setFecha(hoy);
    setError("");
  }

  function reiniciarCuentas() {
    setCuentaId("");
    setCuentas(undefined);
    setErrorCuentas("");
    setIntentoCuentas((actual) => actual + 1);
  }

  async function guardar(datos: Record<string, unknown>, mensaje: string) {
    if (enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    setError("");
    const payload = { ...datos, grupoId: cobro?.id };
    const firma = JSON.stringify(payload);
    const claveRegistro = claves.current.get(firma) ?? crypto.randomUUID();
    claves.current.set(firma, claveRegistro);
    try {
      const { cobro: actualizado } = await consultarLiquidaciones<{ cobro: DetalleCobro }>(
        ruta, "No se pudo guardar el movimiento.",
        { method: "POST", body: JSON.stringify({ ...payload, claveRegistro }) },
      );
      claves.current.delete(firma);
      setCobro(actualizado);
      abrirAccion(null);
      onGuardado();
      toast.success(mensaje);
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo guardar el movimiento.");
      if (error instanceof ErrorApiPedidos && error.status === 409 && datos.cuentaId) reiniciarCuentas();
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  function registrarPago(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if ((accion !== "abonar" && accion !== "devolver") || !cuentaSeleccionada) return;
    void guardar({
      accion,
      monto: monto.trim().replace(",", "."),
      metodo,
      cuentaId,
      fechaOperacion: fecha,
      codigoOperacion: referencia.trim(),
      pedidos: cobro ? undefined : seleccion.map((pedido) => pedido.id),
      vincularClienteId: clienteVinculo?.clienteId,
    }, accion === "abonar" ? "Pago registrado" : "Devolución registrada");
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !enCurso.current) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" showCloseButton={!guardando}>
        <DialogHeader>
          <DialogTitle>{mostrandoPago || (iniciarPago && !cobro) ? "Registrar pago" : "Grupo de cobro"}</DialogTitle>
          <DialogDescription>
            {cobro ? "Prendas y movimientos del grupo " + cobro.id : "Revisa las prendas y registra el importe recibido."}
          </DialogDescription>
        </DialogHeader>

        {errorLectura && (
          <div className="flex items-center justify-between gap-3">
            <p role="alert" className="text-sm text-destructive">{errorLectura}</p>
            <Button variant="outline" onClick={() => { setErrorLectura(""); setIntento(intento + 1); }}>Reintentar</Button>
          </div>
        )}
        {grupoId && !cobro && !errorLectura && <p role="status" className="text-sm text-muted-foreground">Cargando cobro…</p>}

        {(cobro || !grupoId) && (
          <>
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Prendas</h3>
              <ul className="max-h-40 divide-y overflow-y-auto rounded-lg border px-3 text-sm">
                {prendas.map((prenda) => (
                  <li key={prenda.id} className="flex justify-between gap-3 py-2">
                    <div>
                      <span className="font-mono text-xs">{prenda.codigo}</span> {prenda.conjunto}
                      {prenda.estado === "Anulado" && <span className="ml-2 text-xs text-muted-foreground">Anulado</span>}
                    </div>
                    <span className="shrink-0 tabular-nums">{dinero(prenda.monto)}</span>
                  </li>
                ))}
              </ul>
            </section>

            <p className="flex items-center justify-between gap-3 text-sm" aria-live="polite">
              <span className="text-muted-foreground">{aFavor > 0 ? "A favor" : "Saldo pendiente"}</span>
              <strong className="font-semibold tabular-nums">{dinero(aFavor > 0 ? aFavor : porCobrar)}</strong>
            </p>

            {cobro && cobro.movimientos.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Historial de pagos</h3>
                <ul className="max-h-48 divide-y overflow-y-auto rounded-lg border px-3 text-sm">
                  {cobro.movimientos.map((movimiento) => (
                    <li key={movimiento.id} className="space-y-1 py-2">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="font-medium">
                          {nombres[movimiento.tipo]}
                          {revertidos.has(movimiento.id) && <span className="ml-2 text-xs text-muted-foreground">Revertido</span>}
                        </span>
                        <span className="font-semibold tabular-nums">{dinero(movimiento.monto)}</span>
                      </div>
                      <p className="break-words text-xs text-muted-foreground">
                        {movimiento.fecha ?? movimiento.registradoEn.slice(0, 10)}
                        {movimiento.metodo && " · " + movimiento.metodo}
                        {movimiento.metodo && " · " + etiquetaCuenta(movimiento.cuenta)}
                        {movimiento.referencia && " · " + movimiento.referencia}
                        {" · Operador #" + movimiento.registradoPor}
                        {movimiento.origen && " · Abono #" + movimiento.origen}
                      </p>
                      {reversion === movimiento.id ? (
                        <div className="space-y-1">
                          <p className="text-xs">Se corregirá el saldo del grupo. Este registro no envía dinero.</p>
                          <div className="flex flex-wrap gap-2">
                            <Button variant="destructive" size="sm" disabled={guardando} onClick={() =>
                              void guardar({ accion: "revertir", movimientoId: movimiento.id }, "Abono revertido")}>
                              Confirmar reversión
                            </Button>
                            <Button variant="ghost" size="sm" disabled={guardando} onClick={() => setReversion(undefined)}>Cancelar</Button>
                          </div>
                        </div>
                      ) : movimiento.tipo === "Abono" && !revertidos.has(movimiento.id) && (
                        <Button variant="ghost" size="sm" disabled={guardando} onClick={() => {
                          abrirAccion(null);
                          setReversion(movimiento.id);
                        }}>Revertir abono</Button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {cobro && (
              <div className="flex flex-wrap gap-2">
                {porCobrar > 0 && !mostrandoPago && <Button size="sm" variant="outline" disabled={guardando} onClick={() => abrirAccion("abonar")}>Registrar pago</Button>}
                {aFavor > 0 && <Button size="sm" variant="outline" disabled={guardando} onClick={() => abrirAccion("devolver")}>Registrar devolución</Button>}
                {candidatos.length > 0 && <Button size="sm" variant="outline" disabled={guardando} onClick={() => abrirAccion("agregar")}>Agregar prendas</Button>}
              </div>
            )}

            {mostrarFormulario && (
              <form className="space-y-3 rounded-lg border p-3" onSubmit={registrarPago}>
                {accion === "devolver" && <p className="text-sm text-muted-foreground">Registra una devolución ya realizada. El saldo a favor es {dinero(aFavor)}.</p>}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="importe-cobro">Monto en soles</Label>
                    <Input id="importe-cobro" inputMode="decimal" required value={monto} onChange={(event) => setMonto(event.target.value)} disabled={guardando} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="metodo-cobro">Método</Label>
                    <Select value={metodo} onValueChange={(valor) => { setMetodo(valor); setCuentaId(""); }} required disabled={guardando}>
                      <SelectTrigger id="metodo-cobro" className="w-full"><SelectValue placeholder="Selecciona" /></SelectTrigger>
                      <SelectContent>{metodosPago.map((medio) => <SelectItem key={medio} value={medio}>{medio}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="cuenta-cobro">{accion === "devolver" ? "Cuenta de salida" : "Cuenta receptora"}</Label>
                    <Select value={cuentaId} onValueChange={setCuentaId} required disabled={guardando || cuentasDelMetodo.length === 0}>
                      <SelectTrigger id="cuenta-cobro" className="w-full">
                        <SelectValue placeholder={metodo ? "Selecciona una cuenta" : "Selecciona el método primero"} />
                      </SelectTrigger>
                      <SelectContent>{cuentasDelMetodo.map((cuenta) => (
                        <SelectItem key={cuenta.id} value={cuenta.id}>
                          {etiquetaCuenta(cuenta)}
                        </SelectItem>
                      ))}</SelectContent>
                    </Select>
                    {errorCuentas ? (
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <p role="alert" className="text-destructive">{errorCuentas}</p>
                        <Button type="button" variant="outline" size="sm" onClick={reiniciarCuentas}>Reintentar</Button>
                      </div>
                    ) : !cuentas ? (
                      <p role="status" className="text-xs text-muted-foreground">Cargando cuentas…</p>
                    ) : metodo && cuentasDelMetodo.length === 0 && (
                      <p className="text-xs text-muted-foreground">Un administrador debe agregar una cuenta activa para este método.</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="referencia-cobro">Referencia de operación</Label>
                    <Input id="referencia-cobro" required minLength={3} maxLength={100} value={referencia} onChange={(event) => setReferencia(event.target.value)} disabled={guardando} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="fecha-cobro">Fecha de operación</Label>
                    <DatePicker id="fecha-cobro" value={fecha} max={hoy} onChange={setFecha} disabled={guardando} />
                  </div>
                </div>
                <Button type="submit" size="sm" disabled={guardando || !cuentaSeleccionada}>{guardando ? "Guardando…" : accion === "abonar" ? "Guardar pago" : "Guardar devolución"}</Button>
              </form>
            )}

            {accion === "agregar" && (
              <section className="space-y-2 rounded-lg border p-3">
                <h3 className="text-sm font-semibold">Prendas pendientes del cliente</h3>
                <div className="max-h-40 space-y-2 overflow-y-auto">
                  {candidatos.map((pedido) => (
                    <label key={pedido.id} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={agregar.includes(pedido.id)} disabled={guardando} onCheckedChange={(checked) =>
                        setAgregar((ids) => checked === true ? [...ids, pedido.id] : ids.filter((id) => id !== pedido.id))} />
                      <span>{pedido.codigo} · {pedido.conjunto} · {moneda.format(pedido.total)}</span>
                    </label>
                  ))}
                </div>
                <Button size="sm" disabled={guardando || agregar.length === 0} onClick={() =>
                  void guardar({ accion: "agregar", pedidos: agregar }, "Prendas agregadas al cobro")}>
                  Agregar seleccionadas
                </Button>
              </section>
            )}

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
