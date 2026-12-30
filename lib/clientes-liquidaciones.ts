import type { RowDataPacket } from "mysql2/promise";
import { ErrorPedido, texto } from "@/lib/datos-pedido";
import { guardarFicha, interpretarDatosFacturacion } from "@/lib/facturacion";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";
import type { Cliente } from "@/lib/pedidos-types";

export async function crearClienteManual(body: Record<string, unknown> | null): Promise<Cliente> {
  const facturacion = interpretarDatosFacturacion(body);
  const telefono = texto(body?.telefono, 20, "Teléfono");
  const correo = texto(body?.correo, 254, "Correo");
  if (!/^\d{9}$/.test(telefono)) throw new ErrorPedido("Ingresa un teléfono de 9 dígitos.");
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new ErrorPedido("Ingresa un correo válido.");
  if (facturacion.documento === "RUC" && !facturacion.numero.startsWith("10") && !facturacion.direccion) {
    throw new ErrorPedido("Ingresa la dirección para este RUC.");
  }

  return transaccionPedidos(async (conexion) => {
    await conexion.execute("INSERT INTO clientes (nombre,telefono,correo) VALUES (?,?,?)",
      [facturacion.nombre, telefono, correo || null]);
    const [[{ id }]] = await conexion.query<RowDataPacket[]>("SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id");
    await guardarFicha(conexion, id, facturacion);
    return { id, nombre: facturacion.nombre, fotoRuta: null, origen: "MANUAL", telefono, correo: correo || null, codigos: [], facturacion };
  });
}
