import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import type { CuentaCobro, CuentaRegistrada, OpcionCuentaCobro, TitularCobro } from "@/lib/cuentas-cobro-types";
import { ErrorPedido, esId, texto } from "@/lib/datos-pedido";
import { getDb } from "@/lib/db";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";

const cuentas = `SELECT CAST(c.id AS CHAR) AS id,t.nombre AS titular,m.nombre AS metodo,NULLIF(c.banco,'') AS banco
  FROM cuentas_cobro c JOIN titulares_cobro t ON t.id=c.titular_id JOIN metodos_pago m ON m.id=c.metodo_id
  WHERE c.activa=1 AND m.activo=1`;

export async function listarCuentasActivas(): Promise<CuentaCobro[]> {
  const [filas] = await getDb().query<(RowDataPacket & CuentaCobro)[]>(`${cuentas} ORDER BY m.nombre,t.nombre,c.banco`);
  return filas;
}

async function leerTitulares(conexion: PoolConnection | ReturnType<typeof getDb>, id?: string) {
  const [filas] = await conexion.execute<RowDataPacket[]>(`
    SELECT CAST(t.id AS CHAR) AS id,t.nombre AS titular,CAST(m.id AS CHAR) AS metodoId,m.nombre AS metodo,c.banco
    FROM titulares_cobro t
    LEFT JOIN (cuentas_cobro c JOIN metodos_pago m ON m.id=c.metodo_id AND m.activo=1)
      ON c.titular_id=t.id AND c.activa=1
    ${id ? "WHERE t.id=?" : ""} ORDER BY t.nombre,m.nombre,c.banco`, id ? [id] : []);
  const titulares = new Map<string, TitularCobro>();
  for (const { id, titular, metodoId, metodo, banco } of filas) {
    let ficha = titulares.get(id);
    if (!ficha) {
      ficha = { id, titular, tipos: [], opciones: [] };
      titulares.set(id, ficha);
    }
    if (metodoId) {
      ficha.opciones.push({ metodoId, banco });
      const etiqueta = banco || metodo;
      if (!ficha.tipos.includes(etiqueta)) ficha.tipos.push(etiqueta);
    }
  }
  return [...titulares.values()];
}

export function listarTitulares() {
  return leerTitulares(getDb());
}

export async function guardarTitular(body: Record<string, unknown> | null, editar: boolean) {
  const titular = texto(body?.titular, 120, "Titular").replace(/\s+/g, " ");
  const id = body?.id;
  const entrada = body?.opciones;
  if (!titular) throw new ErrorPedido("Ingresa el nombre del titular.");
  if (!Array.isArray(entrada) || entrada.length > 100 || (!editar && !entrada.length)) {
    throw new ErrorPedido("Selecciona una opción de cobro válida.");
  }
  if (editar && !esId(id)) throw new ErrorPedido("El titular no es válido.");
  const opciones: OpcionCuentaCobro[] = entrada.map((opcion) => {
    if (!esId(opcion?.metodoId)) throw new ErrorPedido("Selecciona un método de pago válido.");
    return { metodoId: opcion.metodoId, banco: texto(opcion.banco, 80, "Banco").replace(/\s+/g, " ") };
  });

  try {
    return await transaccionPedidos(async (conexion) => {
      const ids = [...new Set(opciones.map((opcion) => opcion.metodoId))].sort();
      if (ids.length) {
        const [metodos] = await conexion.execute<RowDataPacket[]>(
          `SELECT CAST(id AS CHAR) AS id,requiere_banco AS requiereBanco FROM metodos_pago
           WHERE activo=1 AND id IN (${ids.map(() => "?").join(",")}) ORDER BY id FOR UPDATE`, ids,
        );
        const activos = new Map(metodos.map((metodo) => [metodo.id, Boolean(metodo.requiereBanco)]));
        for (const opcion of opciones) {
          if (!activos.has(opcion.metodoId)) throw new ErrorPedido("Uno de los métodos ya no está activo.", 409);
          if (activos.get(opcion.metodoId) !== Boolean(opcion.banco)) {
            throw new ErrorPedido("Completa el banco en las cuentas de Transferencia.");
          }
        }
      }

      let titularId: string;
      if (editar && esId(id)) {
        const [[actual]] = await conexion.execute<RowDataPacket[]>("SELECT id FROM titulares_cobro WHERE id=? FOR UPDATE", [id]);
        if (!actual) throw new ErrorPedido("El titular no existe.", 404);
        await conexion.execute("UPDATE titulares_cobro SET nombre=? WHERE id=?", [titular, id]);
        titularId = id;
      } else {
        await conexion.execute("INSERT INTO titulares_cobro (nombre) VALUES (?)", [titular]);
        const [[nuevo]] = await conexion.query<RowDataPacket[]>("SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id");
        titularId = nuevo.id;
      }
      await conexion.execute(`UPDATE cuentas_cobro c JOIN metodos_pago m ON m.id=c.metodo_id
        SET c.activa=0 WHERE c.titular_id=? AND m.activo=1`, [titularId]);
      for (const { metodoId, banco } of opciones) {
        await conexion.execute(`INSERT INTO cuentas_cobro (titular_id,metodo_id,banco,activa) VALUES (?,?,?,1)
          ON DUPLICATE KEY UPDATE activa=1`, [titularId, metodoId, banco]);
      }
      return (await leerTitulares(conexion, titularId))[0];
    });
  } catch (error) {
    if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
      throw new ErrorPedido("Ese titular ya está registrado. Puedes editar sus opciones de cobro.", 409);
    }
    throw error;
  }
}

export async function bloquearCuentaActiva(conexion: PoolConnection, id: string, metodo: string): Promise<CuentaRegistrada> {
  const [[cuenta]] = await conexion.execute<(RowDataPacket & CuentaCobro)[]>(`${cuentas} AND c.id=? FOR UPDATE`, [id]);
  if (!cuenta || cuenta.metodo !== metodo) throw new ErrorPedido("Selecciona una cuenta activa del método elegido.", 409);
  return { id: cuenta.id, titular: cuenta.titular, banco: cuenta.banco };
}
