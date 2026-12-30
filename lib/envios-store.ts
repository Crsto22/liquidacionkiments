"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { maximoLoteEnvios, type Envio, type EstadoProgramado } from "@/lib/envios-types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";

type CambioEnvios =
  | { accion: "programar"; pedidos: string[]; fechaEnvio: string; nota: string }
  | { accion: "estado"; pedidoId: string; estado: "En camino" | "Entregado" }
  | { accion: "quitar"; pedidoId: string; estado: EstadoProgramado };

const ruta = "/api/envios";
const claveLocalAnterior = "kiments:envios";
const claveMigracion = "kiments:envios:importado";

async function importarDesdeNavegador(signal: AbortSignal) {
  let guardados: unknown;
  try {
    if (window.localStorage.getItem(claveMigracion)) return;
    guardados = JSON.parse(window.localStorage.getItem(claveLocalAnterior) ?? "null");
  } catch {
    return;
  }
  if (!Array.isArray(guardados)) return;

  // Los identificadores no numéricos pertenecían a los datos de ejemplo.
  const envios = guardados.filter((envio) => typeof envio?.pedidoId === "string" && /^[1-9]\d*$/.test(envio.pedidoId))
    .map(({ pedidoId, fechaEnvio, estado, nota }) => ({ pedidoId, fechaEnvio, estado, nota }));
  for (let inicio = 0; inicio < envios.length; inicio += maximoLoteEnvios) {
    await consultarLiquidaciones(ruta, "No se pudieron importar los envíos guardados en este navegador.", {
      signal, method: "POST",
      body: JSON.stringify({ accion: "importar", envios: envios.slice(inicio, inicio + maximoLoteEnvios) }),
    });
  }
  if (!signal.aborted) {
    try {
      window.localStorage.setItem(claveMigracion, "1");
    } catch {
      // La importación es idempotente aunque el navegador no pueda guardar la marca.
    }
  }
}

export function useEnvios() {
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [errorEnvios, setErrorEnvios] = useState<string>();
  const [cargandoEnvios, setCargandoEnvios] = useState(true);
  const lectura = useRef<AbortController | null>(null);
  const guardando = useRef(false);

  const recargarEnvios = useCallback(async () => {
    if (guardando.current || lectura.current) return;
    const controller = new AbortController();
    lectura.current = controller;
    let errorImportacion: string | undefined;
    try {
      try {
        await importarDesdeNavegador(controller.signal);
      } catch {
        if (controller.signal.aborted) return;
        errorImportacion = "No se pudieron recuperar los envíos guardados en este navegador.";
      }
      const { envios } = await consultarLiquidaciones<{ envios: Envio[] }>(ruta, "No se pudieron cargar los envíos.", {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setEnvios(envios);
      setErrorEnvios(errorImportacion);
    } catch (error) {
      if (!controller.signal.aborted) setErrorEnvios(error instanceof Error ? error.message : "No se pudieron cargar los envíos.");
    } finally {
      if (lectura.current === controller) lectura.current = null;
      if (!controller.signal.aborted) setCargandoEnvios(false);
    }
  }, []);

  useEffect(() => {
    const cargaInicial = window.setTimeout(() => void recargarEnvios(), 0);
    function alVolver() {
      if (document.visibilityState === "visible") void recargarEnvios();
    }
    window.addEventListener("focus", alVolver);
    document.addEventListener("visibilitychange", alVolver);
    const intervalo = window.setInterval(alVolver, 30_000);
    return () => {
      lectura.current?.abort();
      lectura.current = null;
      window.removeEventListener("focus", alVolver);
      document.removeEventListener("visibilitychange", alVolver);
      window.clearTimeout(cargaInicial);
      window.clearInterval(intervalo);
    };
  }, [recargarEnvios]);

  async function guardarEnvio(cambio: CambioEnvios) {
    guardando.current = true;
    lectura.current?.abort();
    lectura.current = null;
    try {
      const { envios } = await consultarLiquidaciones<{ envios: Envio[] }>(ruta, "No se pudo guardar el envío.", {
        method: "POST", body: JSON.stringify(cambio),
      });
      setEnvios(envios);
    } finally {
      guardando.current = false;
    }
  }

  return { envios, errorEnvios, cargandoEnvios, recargarEnvios, guardarEnvio };
}
