export type ResumenPedidosLive = {
  registrados: number;
  pagados: number;
  conversion: number | null;
  comprador: {
    id: string;
    nombre: string;
    tieneFoto: boolean;
    pedidos: number;
    total: number;
  } | null;
};
