"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DatosFacturacion, DocumentoCliente } from "@/lib/facturacion-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";

export function CamposFacturacion({ datos, onChange }: {
  datos: DatosFacturacion;
  onChange: (datos: DatosFacturacion) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">
        Tipo de documento
        <select className="h-9 rounded-md border bg-background px-2" value={datos.documento}
          onChange={(e) => onChange({ ...datos, documento: e.target.value as DocumentoCliente, numero: "" })}>
          <option value="SIN_DOC">Sin documento</option>
          <option value="DNI">DNI</option>
          <option value="RUC">RUC</option>
          <option value="CE">Carné de extranjería</option>
        </select>
      </label>
      {datos.documento !== "SIN_DOC" && <label className="grid gap-1 text-sm">
        Número de documento
        <Input inputMode={datos.documento === "CE" ? "text" : "numeric"} required
          maxLength={datos.documento === "CE" ? 20 : datos.documento === "DNI" ? 8 : 11}
          pattern={datos.documento === "CE" ? "[A-Za-z0-9]{6,20}" : datos.documento === "DNI" ? "[0-9]{8}" : "[0-9]{11}"}
          value={datos.numero} onChange={(e) => onChange({ ...datos, numero: e.target.value })} />
      </label>}
      <label className="grid gap-1 text-sm sm:col-span-2">
        Nombres o razón social
        <Input required maxLength={200} value={datos.nombre}
          onChange={(e) => onChange({ ...datos, nombre: e.target.value })} />
      </label>
      <label className="grid gap-1 text-sm sm:col-span-2">
        Dirección
        <Input maxLength={250} value={datos.direccion}
          onChange={(e) => onChange({ ...datos, direccion: e.target.value })} />
      </label>
    </div>
  );
}

export function guardarFacturacionCliente(id: string, datos: DatosFacturacion) {
  return consultarLiquidaciones<{ datos: DatosFacturacion }>(
    `/api/facturacion?cliente=${encodeURIComponent(id)}`, "No se pudieron guardar los datos de facturación.",
    { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) },
  );
}

export function useFacturacionCliente(id: string, nombre: string) {
  const [datos, setDatos] = useState<DatosFacturacion | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const control = new AbortController();
    void consultarLiquidaciones<{ datos: DatosFacturacion | null }>(
      `/api/facturacion?cliente=${encodeURIComponent(id)}`, "No se pudieron cargar los datos del cliente.",
      { signal: control.signal },
    ).then((respuesta) => {
      if (!control.signal.aborted) setDatos(respuesta.datos ?? { documento: "DNI", numero: "", nombre, direccion: "" });
    }).catch((fallo: Error) => {
      if (!control.signal.aborted) setError(fallo.message);
    });
    return () => control.abort();
  }, [id, nombre]);
  return { datos, setDatos, error, setError };
}

export function EditorFacturacionCliente({ id, nombre, onGuardado }: {
  id: string;
  nombre: string;
  onGuardado: (datos: DatosFacturacion) => void;
}) {
  const { datos, setDatos, error, setError } = useFacturacionCliente(id, nombre);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  return (
    <form className="grid gap-3 rounded-lg border p-4" onSubmit={async (e) => {
      e.preventDefault();
      if (!datos || guardando) return;
      setGuardando(true);
      setError("");
      try {
        const respuesta = await guardarFacturacionCliente(id, datos);
        onGuardado(respuesta.datos);
        setGuardado(true);
      } catch (fallo) {
        setError((fallo as Error).message);
      } finally {
        setGuardando(false);
      }
    }}>
      <h3 className="text-sm font-medium">Datos de facturación</h3>
      {datos && <CamposFacturacion datos={datos} onChange={(nuevo) => { setDatos(nuevo); setGuardado(false); }} />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {guardado && <p role="status" className="text-sm">Datos guardados.</p>}
      {datos && <Button size="sm" className="justify-self-start" disabled={guardando}>Guardar datos</Button>}
      {!datos && !error && <p role="status" className="text-sm">Cargando datos de facturación…</p>}
    </form>
  );
}
