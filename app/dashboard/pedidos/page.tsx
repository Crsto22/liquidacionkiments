import PedidosPage from "./pedidos-client";
import { connection } from "next/server";
import { ambienteFacturacion } from "@/lib/facturacion-ambiente";

export const instant = false;

export default async function Page() {
  await connection();
  return <PedidosPage ambiente={ambienteFacturacion()} />;
}
