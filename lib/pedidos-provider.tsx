"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { consultarLiquidaciones, ErrorApiPedidos } from "@/lib/pedidos-store";
import type { Pedido, RegistroPagoPedido, RegistroPedido } from "@/lib/pedidos-types";

import type { ResumenCobro } from "@/lib/cobros-types";

type PedidosContexto = {
  cobros: ResumenCobro[];
  pedidos: Pedido[];
  cargando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
  marcarFotoCliente: (clienteId: string) => void;
  registrarPedido: (input: RegistroPedido) => Promise<Pedido>;
  cerrarPedido: (id: string, accion: "pago" | "anulacion", pago?: RegistroPagoPedido) => Promise<Pedido>;
  anularPedidos: (ids: string[]) => Promise<PromiseSettledResult<Pedido>[]>;
};

const PedidosContext = createContext<PedidosContexto | null>(null);

function solicitarCambio(ruta: string, metodo: "POST" | "PATCH", body: unknown) {
  return consultarLiquidaciones<{ pedido: Pedido }>(ruta, "No se pudo guardar el pedido.", {
    method: metodo,
    body: JSON.stringify(body),
  }).then(({ pedido }) => pedido);
}

function rutaCierre(id: string, accion: "pago" | "anulacion") {
  return "/api/pedidos/" + id + "/" + accion;
}

export function PedidosProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [datos, setDatos] = useState<{ pedidos: Pedido[]; cobros: ResumenCobro[] }>({ pedidos: [], cobros: [] });
  const { pedidos, cobros } = datos;
  const bajasPendientes = pedidos.some((pedido) => pedido.bajaPendiente);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lectura = useRef<AbortController | null>(null);

  const marcarFotoCliente = useCallback((clienteId: string) => {
    setDatos((anterior) => ({
      ...anterior,
      pedidos: anterior.pedidos.map((pedido) => pedido.clienteId === clienteId && !pedido.clienteTieneFoto
        ? { ...pedido, clienteTieneFoto: true }
        : pedido),
    }));
  }, []);

  const recargar = useCallback(() => {
    lectura.current?.abort();
    const controller = new AbortController();
    lectura.current = controller;
    return consultarLiquidaciones<typeof datos>("/api/pedidos", "No se pudieron cargar los pedidos.", {
      signal: controller.signal,
    }).then((actualizados) => {
      if (controller.signal.aborted) return;
      setDatos(actualizados);
      setError(null);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setError(error instanceof Error ? error.message : "No se pudieron cargar los pedidos.");
      }
    }).finally(() => {
      if (!controller.signal.aborted) setCargando(false);
      if (lectura.current === controller) lectura.current = null;
    });
  }, []);


  useEffect(() => {
    if (pathname === "/dashboard" || pathname === "/dashboard/reportes" || pathname === "/dashboard/metodos-pago" ||
      pathname.startsWith("/dashboard/comprobantes") || pathname.startsWith("/dashboard/pedidos/")) return;
    void recargar();
    const alVolver = () => { void recargar(); };
    window.addEventListener("focus", alVolver);
    return () => {
      lectura.current?.abort();
      window.removeEventListener("focus", alVolver);
    };
  }, [pathname, recargar]);

  useEffect(() => {
    if (!bajasPendientes || !["/dashboard/pedidos", "/dashboard/live", "/dashboard/envios"].includes(pathname)) return;
    const intervalo = window.setInterval(() => {
      if (!document.hidden && !lectura.current) void recargar();
    }, 15000);
    return () => window.clearInterval(intervalo);
  }, [bajasPendientes, pathname, recargar]);

  async function guardar(ruta: string, metodo: "POST" | "PATCH", body: unknown) {
    try {
      const pedido = await solicitarCambio(ruta, metodo, body);
      if (!pedido.grupoCobroId) {
        setDatos((prev) => ({ ...prev, pedidos: prev.pedidos.some((item) => item.id === pedido.id)
          ? prev.pedidos.map((item) => item.id === pedido.id ? pedido : item)
          : [pedido, ...prev.pedidos] }));
      }
      void recargar();
      return pedido;
    } catch (error) {
      if (error instanceof ErrorApiPedidos && error.status === 409) void recargar();
      throw error;
    }
  }

  function registrarPedido(input: RegistroPedido) {
    return guardar("/api/pedidos", "POST", input);
  }

  function cerrarPedido(id: string, accion: "pago" | "anulacion", pago?: RegistroPagoPedido) {
    return guardar(rutaCierre(id, accion), "PATCH", pago ?? {});
  }

  async function anularPedidos(ids: string[]) {
    const resultados: PromiseSettledResult<Pedido>[] = [];
    const simultaneos = 6;
    for (let inicio = 0; inicio < ids.length; inicio += simultaneos) {
      const lote = ids.slice(inicio, inicio + simultaneos);
      resultados.push(...await Promise.allSettled(
        lote.map((id) => solicitarCambio(rutaCierre(id, "anulacion"), "PATCH", {})),
      ));
    }

    const anulados = new Map<string, Pedido>();
    for (const resultado of resultados) {
      if (resultado.status === "fulfilled") anulados.set(resultado.value.id, resultado.value);
    }
    if (anulados.size > 0) {
      setDatos((prev) => ({ ...prev, pedidos: prev.pedidos.map((pedido) => {
        const actualizado = anulados.get(pedido.id);
        return actualizado && !actualizado.grupoCobroId ? actualizado : pedido;
      }) }));
    }
    void recargar();
    return resultados;
  }


  return (
    <PedidosContext.Provider value={{ pedidos, cobros, cargando, error, recargar, marcarFotoCliente, registrarPedido, cerrarPedido, anularPedidos }}>
      {children}
    </PedidosContext.Provider>
  );
}

export function usePedidos() {
  const contexto = useContext(PedidosContext);
  if (!contexto) throw new Error("Falta el proveedor de pedidos.");
  return contexto;
}
