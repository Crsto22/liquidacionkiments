"use client";

import { useEffect, useState } from "react";
import { FotoCliente } from "@/components/foto-cliente";
import { Button } from "@/components/ui/button";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import type { Cliente } from "@/lib/pedidos-types";

type Resultado = { codigo: string; clientes: Cliente[]; error?: string };

export function useClientePorCodigo(codigo: string, activo: boolean, elegirUnico: boolean) {
  const consulta = activo && /^\d{4}$/.test(codigo) ? codigo : null;
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [clienteId, setClienteId] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!consulta) return;
    const controller = new AbortController();
    void consultarLiquidaciones<{ clientes: Cliente[] }>(
      "/api/clientes?codigo=" + consulta,
      "No se pudieron buscar los clientes de este código.",
      { signal: controller.signal },
    ).then(({ clientes }) => {
      if (!controller.signal.aborted) setResultado({ codigo: consulta, clientes });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setResultado({
          codigo: consulta,
          clientes: [],
          error: error instanceof Error ? error.message : "No se pudieron buscar los clientes.",
        });
      }
    });
    return () => controller.abort();
  }, [consulta, intento]);

  const actual = consulta && resultado?.codigo === consulta ? resultado : null;
  const candidatos = actual?.clientes ?? [];
  const cliente = elegirUnico && candidatos.length === 1
    ? candidatos[0]
    : candidatos.find((candidato) => candidato.id === clienteId);
  const requiereElegir = candidatos.length > 0 && !cliente;
  const buscando = Boolean(consulta && !actual);

  function reiniciar() {
    setResultado(null);
    setClienteId("");
  }

  function reintentar() {
    setResultado(null);
    setIntento((valor) => valor + 1);
  }

  return {
    cliente,
    bloqueado: buscando || requiereElegir,
    opciones: requiereElegir ? (
      <div className="animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none space-y-2 pt-2 duration-200">
        <p className="text-xs font-medium">Elige el cliente de este pedido</p>
        <ul className="max-h-44 space-y-1 overflow-y-auto">
          {candidatos.map((candidato) => (
            <li key={candidato.id}>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-left text-xs hover:bg-muted/60 disabled:opacity-50"
                onClick={() => setClienteId(candidato.id)}
              >
                <FotoCliente
                  id={candidato.id}
                  nombre={candidato.nombre}
                  disponible={Boolean(candidato.fotoRuta)}
                  size={28}
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{candidato.nombre}</span>
                  <span className="block text-[10px] text-muted-foreground">Cliente #{candidato.id}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    ) : null,
    error: actual?.error ? (
      <div className="flex items-center gap-2 pt-1 text-xs text-destructive" role="status">
        {actual.error}
        <Button type="button" size="sm" variant="link" onClick={reintentar}>Reintentar</Button>
      </div>
    ) : null,
    cambiar: cliente && (!elegirUnico || candidatos.length > 1) ? (
      <Button type="button" size="sm" variant="link" className="h-auto px-1 py-0.5 text-xs" onClick={() => setClienteId("")}>
        Cambiar
      </Button>
    ) : null,
    reiniciar,
    limpiarSeleccion: () => setClienteId(""),
  };
}
