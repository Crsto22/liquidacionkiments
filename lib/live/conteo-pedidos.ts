import type { Pedido } from "@/lib/pedidos-types";
import { claveSalaLive } from "./use-metricas-live";

export function contarPedidosHoyPorSala(pedidos: readonly Pedido[], dia: string) {
  const salas = new Map<string, Map<string, number>>();
  for (const pedido of pedidos) {
    if (pedido.fechaISO !== dia || pedido.estado === "Anulado") continue;
    const clave = claveSalaLive(pedido.live, pedido.liveSalaId);
    if (!clave) continue;
    const codigos = salas.get(clave) ?? new Map<string, number>();
    codigos.set(pedido.codigo, (codigos.get(pedido.codigo) ?? 0) + 1);
    salas.set(clave, codigos);
  }
  return salas;
}
