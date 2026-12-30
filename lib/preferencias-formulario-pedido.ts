"use client";

import { useSyncExternalStore } from "react";

const clave = "kiments:campos-formulario-pedido:v1";
const evento = "kiments:campos-formulario-pedido";
const valoresIniciales = { color: true, talla: true, tipo: true };
type Campos = typeof valoresIniciales;

let ultimaLectura: string | null | undefined;
let preferencias: Campos = valoresIniciales;

function obtenerPreferencias(): Campos {
  try {
    const guardado = window.localStorage.getItem(clave);
    if (guardado === ultimaLectura) return preferencias;
    ultimaLectura = guardado;
    preferencias = valoresIniciales;
    if (guardado) {
      const campos = JSON.parse(guardado) as Partial<Campos> | null;
      preferencias = {
        color: typeof campos?.color === "boolean" ? campos.color : true,
        talla: typeof campos?.talla === "boolean" ? campos.talla : true,
        tipo: typeof campos?.tipo === "boolean" ? campos.tipo : true,
      };
    }
  } catch {
    // Se mantienen los valores disponibles si el almacenamiento está bloqueado.
  }
  return preferencias;
}

function suscribir(avisar: () => void) {
  const alCambiarStorage = (cambio: StorageEvent) => {
    if (cambio.key === clave || cambio.key === null) avisar();
  };
  window.addEventListener("storage", alCambiarStorage);
  window.addEventListener(evento, avisar);
  return () => {
    window.removeEventListener("storage", alCambiarStorage);
    window.removeEventListener(evento, avisar);
  };
}

function cambiarCampo(campo: keyof Campos, activo: boolean) {
  const actuales = obtenerPreferencias();
  if (actuales[campo] === activo) return;
  preferencias = { ...actuales, [campo]: activo };
  try {
    const guardado = JSON.stringify(preferencias);
    window.localStorage.setItem(clave, guardado);
    ultimaLectura = guardado;
  } catch {
    // Si falla el guardado, ambos formularios comparten la preferencia en memoria.
  }
  window.dispatchEvent(new Event(evento));
}

const obtenerValoresIniciales = () => valoresIniciales;

export function usePreferenciasFormularioPedido() {
  const campos = useSyncExternalStore(suscribir, obtenerPreferencias, obtenerValoresIniciales);
  return { campos, cambiarCampo };
}
