"use client";

import { useCallback, useEffect, useState } from "react";

const claveAlmacenamiento = "kiments:live-metricas:v2";
const maxPuntos = 60;
const calendarioLima = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" });

type PuntoEspectadores = { t: number; v: number };
type MetricasLive = { puntos: PuntoEspectadores[]; max: number };
export type MetricasPorLive = Record<string, MetricasLive>;
type MetricasDiarias = { dia: string; salas: MetricasPorLive };

export function claveSalaLive(usuario?: string, sala?: string) {
  const cuenta = usuario?.trim().replace(/^@+/, "").toLowerCase();
  return cuenta && sala ? `${cuenta}:${sala}` : null;
}

export function metricasDeHoy(datos: MetricasDiarias, dia: string): MetricasPorLive {
  return datos.dia === dia ? datos.salas : {};
}

export function agregarMuestraLive(datos: MetricasDiarias, clave: string, count: number, ahora: number): MetricasDiarias {
  const dia = calendarioLima.format(ahora);
  const salas = metricasDeHoy(datos, dia);
  const anterior = salas[clave] ?? { puntos: [], max: 0 };
  const ultimo = anterior.puntos.at(-1);
  const base = ultimo && ahora - ultimo.t < 1000 ? anterior.puntos.slice(0, -1) : anterior.puntos;
  const puntos = [...base, { t: ahora, v: count }].slice(-maxPuntos);
  return { dia, salas: { ...salas, [clave]: { puntos, max: Math.max(anterior.max, count) } } };
}

function leerMetricas(dia: string): MetricasDiarias {
  const vacio = { dia, salas: {} };
  if (typeof window === "undefined") return vacio;
  try {
    const datos = JSON.parse(window.localStorage.getItem(claveAlmacenamiento) ?? "null") as MetricasDiarias | null;
    if (datos?.dia !== dia || !datos.salas || typeof datos.salas !== "object") return vacio;

    const salas: MetricasPorLive = {};
    for (const [clave, valor] of Object.entries(datos.salas)) {
      if (!valor || !Array.isArray(valor.puntos)) continue;
      const puntos = valor.puntos.filter((punto) =>
        punto && Number.isFinite(punto.t) && Number.isFinite(punto.v) &&
        punto.v >= 0 && calendarioLima.format(punto.t) === dia,
      ).slice(-maxPuntos);
      if (!puntos.length) continue;
      salas[clave] = { puntos, max: Math.max(Number.isFinite(valor.max) ? valor.max : 0, ...puntos.map(({ v }) => v)) };
    }
    return { dia, salas };
  } catch {
    return vacio;
  }
}

export function useMetricasLive() {
  const [dia, setDia] = useState(() => calendarioLima.format(new Date()));
  const [datos, setDatos] = useState(() => leerMetricas(dia));

  useEffect(() => {
    let reloj: number;
    function actualizarDia() {
      window.clearTimeout(reloj);
      const ahora = Date.now();
      const actual = calendarioLima.format(ahora);
      setDia(actual);
      const siguiente = Date.parse(`${actual}T00:00:00-05:00`) + 86400000;
      reloj = window.setTimeout(actualizarDia, Math.max(1, siguiente - ahora));
    }
    actualizarDia();
    window.addEventListener("focus", actualizarDia);
    document.addEventListener("visibilitychange", actualizarDia);
    return () => {
      window.clearTimeout(reloj);
      window.removeEventListener("focus", actualizarDia);
      document.removeEventListener("visibilitychange", actualizarDia);
    };
  }, []);

  useEffect(() => {
    if (datos.dia !== calendarioLima.format(new Date())) return;
    try {
      window.localStorage.setItem(claveAlmacenamiento, JSON.stringify(datos));
    } catch {
      // Las métricas siguen disponibles en memoria.
    }
  }, [datos]);

  const registrarEspectadores = useCallback((usuario: string, sala: string, count: number) => {
    const clave = claveSalaLive(usuario, sala);
    if (!clave || !Number.isFinite(count) || count < 0) return;
    const ahora = Date.now();
    setDia(calendarioLima.format(ahora));
    setDatos((prev) => agregarMuestraLive(prev, clave, count, ahora));
  }, []);

  return { dia, metricas: metricasDeHoy(datos, dia), registrarEspectadores };
}

