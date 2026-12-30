export function clienteParaVincular<T extends { codigo: string; clienteId?: string | null }>(
  prendas: readonly T[],
): T | undefined {
  const vinculada = prendas.find((prenda) => prenda.clienteId);
  const sinCliente = prendas.filter((prenda) => !prenda.clienteId);
  if (!vinculada || !sinCliente.length) return;
  if (prendas.some((prenda) => prenda.clienteId && prenda.clienteId !== vinculada.clienteId)) return;

  const codigosCliente = new Set(prendas.filter((prenda) => prenda.clienteId).map((prenda) => prenda.codigo));
  if (sinCliente.every((prenda) => codigosCliente.has(prenda.codigo))) return vinculada;
}
