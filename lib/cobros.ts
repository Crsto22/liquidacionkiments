import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import type { DetalleCobro, MovimientoCobro, PrendaCobro, ResumenCobro } from "@/lib/cobros-types";
import { bloquearCuentaActiva } from "@/lib/cuentas-cobro";
import type { BancoCobro } from "@/lib/cuentas-cobro-types";
import { ErrorPedido, esId, interpretarPago } from "@/lib/datos-pedido";
import { clienteParaVincular } from "@/lib/seleccion-cobro";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";

type Grupo = { id: string; clienteId: string | null };
type FilaPrenda = RowDataPacket & PrendaCobro & { clienteId: string | null; grupoId: string | null };
type FilaMovimiento = RowDataPacket & Omit<MovimientoCobro, "cuenta"> & {
  grupoId: string;
  cuentaId: string | null;
  cuentaTitular: string | null;
  cuentaBanco: BancoCobro | null;
};
type FilaResumen = RowDataPacket & Pick<ResumenCobro, "id" | "total" | "abonado" | "devuelto">;

const columnasPrenda = `CAST(id AS CHAR) AS id, codigo, conjunto, estado,
  CAST(total * 100 AS UNSIGNED) AS monto, CAST(cliente_id AS CHAR) AS clienteId,
  CAST(grupo_cobro_id AS CHAR) AS grupoId`;
const columnasMovimiento = `CAST(id AS CHAR) AS id, CAST(grupo_id AS CHAR) AS grupoId,
  tipo, monto_centimos AS monto, metodo_pago AS metodo, codigo_operacion AS referencia,
  CAST(cuenta_cobro_id AS CHAR) AS cuentaId, cuenta_titular AS cuentaTitular, cuenta_banco AS cuentaBanco,
  DATE_FORMAT(fecha_operacion, '%Y-%m-%d') AS fecha,
  CAST(movimiento_origen_id AS CHAR) AS origen, registrado_por AS registradoPor,
  DATE_FORMAT(registrado_en, '%Y-%m-%d %H:%i:%s') AS registradoEn`;


function idsPedidos(valor: unknown): string[] {
  if (!Array.isArray(valor) || valor.length === 0 || !valor.every(esId)) {
    throw new ErrorPedido("Selecciona al menos un pedido válido.");
  }
  return [...new Set(valor)].sort((a, b) => a.length - b.length || a.localeCompare(b));
}

function centimos(valor: unknown) {
  if (typeof valor !== "string" || !/^\d{1,13}(?:\.\d{1,2})?$/.test(valor)) {
    throw new ErrorPedido("Ingresa un monto válido con hasta dos decimales.");
  }
  const [entero, decimales = ""] = valor.split(".");
  const monto = Number(entero) * 100 + Number(decimales.padEnd(2, "0"));
  if (monto <= 0) throw new ErrorPedido("El monto debe ser mayor que cero.");
  return monto;
}

function resumen(id: string, total: number, abonado: number, devuelto: number): ResumenCobro {
  const recibido = abonado - devuelto;
  return {
    id, total, abonado, devuelto, recibido,
    porCobrar: Math.max(0, total - recibido),
    aFavor: Math.max(0, recibido - total),
  };
}

export async function listarResumenesCobro(conexion: PoolConnection) {
  const [filas] = await conexion.query<FilaResumen[]>(`
    SELECT CAST(g.id AS CHAR) AS id, COALESCE(p.total, 0) AS total,
      COALESCE(m.abonado, 0) AS abonado, COALESCE(m.devuelto, 0) AS devuelto
    FROM grupos_cobro g
    LEFT JOIN (
      SELECT grupo_cobro_id, SUM(total * 100) AS total FROM pedidos
      WHERE grupo_cobro_id IS NOT NULL AND estado != 'Anulado' GROUP BY grupo_cobro_id
    ) p ON p.grupo_cobro_id = g.id
    LEFT JOIN (
      SELECT grupo_id, SUM(CASE tipo WHEN 'Abono' THEN CAST(monto_centimos AS SIGNED)
        WHEN 'Reversion' THEN -CAST(monto_centimos AS SIGNED) ELSE 0 END) AS abonado,
        SUM(IF(tipo = 'Devolucion', monto_centimos, 0)) AS devuelto
      FROM movimientos_cobro GROUP BY grupo_id
    ) m ON m.grupo_id = g.id`);
  return filas.map(({ id, total, abonado, devuelto }) =>
    resumen(id, Number(total), Number(abonado), Number(devuelto)));
}

export async function buscarGrupoCobro(conexion: PoolConnection, id: string, bloquear = false) {
  const [[grupo]] = await conexion.execute<(RowDataPacket & Grupo)[]>(
    `SELECT CAST(id AS CHAR) AS id, CAST(cliente_id AS CHAR) AS clienteId
     FROM grupos_cobro WHERE id = CAST(? AS UNSIGNED)${bloquear ? " FOR UPDATE" : ""}`,
    [id],
  );
  if (!grupo) throw new ErrorPedido("El grupo de cobro no existe.", 404);
  return grupo;
}

async function detalle(conexion: PoolConnection, grupo: Grupo): Promise<DetalleCobro> {
  const [filasPrenda] = await conexion.execute<FilaPrenda[]>(
    `SELECT ${columnasPrenda} FROM pedidos WHERE grupo_cobro_id = CAST(? AS UNSIGNED) ORDER BY pedidos.id`,
    [grupo.id],
  );
  const [filasMovimiento] = await conexion.execute<FilaMovimiento[]>(
    `SELECT ${columnasMovimiento} FROM movimientos_cobro
      WHERE grupo_id = CAST(? AS UNSIGNED) ORDER BY movimientos_cobro.id DESC`,
    [grupo.id],
  );
  const prendas = filasPrenda.map(({ id, codigo, conjunto, estado, monto }) =>
    ({ id, codigo, conjunto, estado, monto: Number(monto) }));
  const movimientos = filasMovimiento.map(({ id, tipo, monto, metodo, referencia, fecha, origen, registradoPor, registradoEn, cuentaId, cuentaTitular, cuentaBanco }) => ({
    id, tipo, monto: Number(monto), metodo, referencia, fecha, origen, registradoPor, registradoEn,
    cuenta: cuentaId && cuentaTitular ? { id: cuentaId, titular: cuentaTitular, banco: cuentaBanco } : null,
  }));
  const total = prendas.reduce((suma, prenda) => suma + (prenda.estado === "Anulado" ? 0 : prenda.monto), 0);
  const abonado = movimientos.reduce((suma, movimiento) => {
    if (movimiento.tipo === "Abono") return suma + movimiento.monto;
    if (movimiento.tipo === "Reversion") return suma - movimiento.monto;
    return suma;
  }, 0);
  const devuelto = movimientos.reduce((suma, movimiento) =>
    suma + (movimiento.tipo === "Devolucion" ? movimiento.monto : 0), 0);
  return { ...resumen(grupo.id, total, abonado, devuelto), clienteId: grupo.clienteId, prendas, movimientos };
}

export async function consultarCobro(id: unknown) {
  if (!esId(id)) throw new ErrorPedido("El grupo de cobro no es válido.");
  return transaccionPedidos(async (conexion) => detalle(conexion, await buscarGrupoCobro(conexion, id)), true);
}

export async function sincronizarCobro(conexion: PoolConnection, grupo: Grupo, operador: number) {
  const actual = await detalle(conexion, grupo);
  const estado = actual.porCobrar > 0 ? "Pendiente" : "Pagado";
  await conexion.execute(
    `UPDATE pedidos SET estado = ?, cerrado_por = ?, cerrado_en = IF(? = 'Pagado', CURRENT_TIMESTAMP(3), NULL)
     WHERE grupo_cobro_id = CAST(? AS UNSIGNED) AND estado != 'Anulado' AND estado != ?`,
    [estado, estado === "Pagado" ? operador : null, estado, grupo.id, estado],
  );
  return {
    ...actual,
    prendas: actual.prendas.map((prenda) => prenda.estado === "Anulado" ? prenda : { ...prenda, estado }),
  };
}

async function bloquearPrendas(conexion: PoolConnection, ids: string[]) {
  const [pedidos] = await conexion.execute<FilaPrenda[]>(
    `SELECT ${columnasPrenda} FROM pedidos WHERE id IN (${ids.map(() => "CAST(? AS UNSIGNED)").join(", ")})
      ORDER BY pedidos.id FOR UPDATE`,
    ids,
  );
  if (pedidos.length !== ids.length) throw new ErrorPedido("Un pedido seleccionado ya no existe.", 404);
  return pedidos;
}

function validarPrendas(prendas: FilaPrenda[], clienteId: string | null) {
  if ((!clienteId && prendas.length > 1) || prendas.some((pedido) => pedido.clienteId !== clienteId)) {
    throw new ErrorPedido("Selecciona prendas de la misma ficha de cliente. Los pedidos sin cliente se abonan por separado.");
  }
  if (prendas.some((pedido) => pedido.grupoId || pedido.estado !== "Pendiente")) {
    throw new ErrorPedido("Selecciona pedidos pendientes que aún no estén en un grupo.", 409);
  }
}

async function vincularPrendas(conexion: PoolConnection, grupoId: string, ids: string[]) {
  await conexion.execute(
    `UPDATE pedidos SET grupo_cobro_id = CAST(? AS UNSIGNED)
     WHERE id IN (${ids.map(() => "CAST(? AS UNSIGNED)").join(", ")})`,
    [grupoId, ...ids],
  );
}

export async function guardarCobro(body: Record<string, unknown> | null, operador: number) {
  const accion = body?.accion;
  if (accion !== "abonar" && accion !== "devolver" && accion !== "revertir" && accion !== "agregar") {
    throw new ErrorPedido("La acción de cobro no es válida.");
  }
  const grupoId = body?.grupoId;
  const crear = accion === "abonar" && grupoId == null;
  if (!crear && !esId(grupoId)) throw new ErrorPedido("El grupo de cobro no es válido.");
  const confirmacion = body?.vincularClienteId;
  const vincularClienteId = esId(confirmacion) ? confirmacion : undefined;
  if (confirmacion !== undefined && (!crear || !vincularClienteId)) {
    throw new ErrorPedido("La ficha de cliente a vincular no es válida.");
  }
  const ids = crear || accion === "agregar" ? idsPedidos(body?.pedidos) : [];
  const pago = accion === "abonar" || accion === "devolver" ? interpretarPago(body) : null;
  const monto = pago ? centimos(body?.monto) : 0;
  const origen = accion === "revertir" && esId(body?.movimientoId) ? body.movimientoId : null;
  if (accion === "revertir" && !origen) throw new ErrorPedido("Selecciona un abono válido.");
  const clave = typeof body?.claveRegistro === "string" ? body.claveRegistro : "";
  if (accion !== "agregar" && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(clave)) {
    throw new ErrorPedido("La clave de registro no es válida.");
  }
  const tipo = accion === "abonar" ? "Abono" : accion === "devolver" ? "Devolucion" : "Reversion";

  try {
    return await transaccionPedidos(async (conexion) => {
      let grupo: Grupo | null = crear ? null : await buscarGrupoCobro(conexion, grupoId as string, true);
      const prendas = ids.length ? await bloquearPrendas(conexion, ids) : [];

      if (accion === "agregar" && grupo) {
        const cobro = await detalle(conexion, grupo);
        const nuevas = prendas.filter((prenda) => prenda.grupoId !== grupoId);
        if (!nuevas.length) return cobro;
        if (!grupo.clienteId || cobro.porCobrar === 0) {
          throw new ErrorPedido("Solo puedes agregar prendas del mismo cliente a un grupo con saldo por cobrar.", 409);
        }
        validarPrendas(nuevas, grupo.clienteId);
        await vincularPrendas(conexion, grupo.id, nuevas.map((prenda) => prenda.id));
        return sincronizarCobro(conexion, grupo, operador);
      }

      const [[previo]] = await conexion.execute<FilaMovimiento[]>(
        `SELECT ${columnasMovimiento} FROM movimientos_cobro WHERE clave_registro = ?`, [clave],
      );
      if (previo) {
        const mismoGrupo = grupo ? grupo.id === previo.grupoId : prendas.every((prenda) => prenda.grupoId === previo.grupoId);
        if (!mismoGrupo || previo.tipo !== tipo || previo.origen !== origen ||
            (pago && (Number(previo.monto) !== monto || previo.metodo !== pago.metodo ||
              previo.referencia !== pago.codigoOperacion || previo.fecha !== pago.fechaOperacion || previo.cuentaId !== pago.cuentaId))) {
          throw new ErrorPedido("La clave corresponde a otro registro de cobro.", 409);
        }
        const registrado = grupo ?? await buscarGrupoCobro(conexion, previo.grupoId, true);
        if (vincularClienteId && registrado.clienteId !== vincularClienteId) {
          throw new ErrorPedido("La clave corresponde a otro registro de cobro.", 409);
        }
        return detalle(conexion, registrado);
      }

      if (!grupo) {
        const clienteId = vincularClienteId ?? prendas[0].clienteId;
        if (vincularClienteId && clienteParaVincular(prendas)?.clienteId !== vincularClienteId) {
          throw new ErrorPedido("Revisa los pedidos seleccionados. Solo puedes vincular pedidos sin cliente que compartan código con la ficha confirmada.", 409);
        }
        const prendasDelCobro = vincularClienteId
          ? prendas.map((prenda) => ({ ...prenda, clienteId: prenda.clienteId ?? vincularClienteId }))
          : prendas;
        validarPrendas(prendasDelCobro, clienteId);
        if (!prendas.some((prenda) => Number(prenda.monto) > 0)) {
          throw new ErrorPedido("Confirma los regalos directamente desde Pedidos.");
        }
        await conexion.execute("INSERT INTO grupos_cobro (cliente_id, creado_por) VALUES (?, ?)", [clienteId, operador]);
        const [[nuevo]] = await conexion.query<(RowDataPacket & { id: string })[]>("SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id");
        grupo = { id: nuevo.id, clienteId };
        await vincularPrendas(conexion, grupo.id, ids);
        if (vincularClienteId) {
          await conexion.execute(
            "UPDATE pedidos p JOIN clientes c ON c.id = CAST(? AS UNSIGNED) " +
              "SET p.cliente_id = c.id, p.nombre_cliente = c.nombre " +
              "WHERE p.grupo_cobro_id = CAST(? AS UNSIGNED) AND p.cliente_id IS NULL",
            [vincularClienteId, grupo.id],
          );
        }
      }

      const actual = await detalle(conexion, grupo);
      const cuenta = pago ? await bloquearCuentaActiva(conexion, pago.cuentaId, pago.metodo) : null;
      let montoMovimiento = monto;
      if (accion === "abonar" && actual.porCobrar === 0) {
        throw new ErrorPedido("El grupo ya está cubierto.", 409);
      }
      if (accion === "devolver" && monto > actual.aFavor) {
        throw new ErrorPedido("La devolución no puede superar el saldo a favor.", 409);
      }
      if (accion === "revertir") {
        const abono = actual.movimientos.find((movimiento) => movimiento.id === origen && movimiento.tipo === "Abono");
        if (!abono) throw new ErrorPedido("No se encontró el abono que deseas revertir.", 404);
        if (actual.movimientos.some((movimiento) => movimiento.origen === origen)) {
          throw new ErrorPedido("Ese abono ya fue revertido.", 409);
        }
        montoMovimiento = abono.monto;
      }

      await conexion.execute(
        `INSERT INTO movimientos_cobro
          (grupo_id, clave_registro, tipo, monto_centimos, metodo_pago, codigo_operacion,
           fecha_operacion, movimiento_origen_id, registrado_por, cuenta_cobro_id, cuenta_titular, cuenta_banco)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [grupo.id, clave, tipo, montoMovimiento, pago?.metodo ?? null, pago?.codigoOperacion ?? null,
          pago?.fechaOperacion ?? null, origen, operador, cuenta?.id ?? null, cuenta?.titular ?? null, cuenta?.banco ?? null],
      );
      return sincronizarCobro(conexion, grupo, operador);
    });
  } catch (error) {
    if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
      throw new ErrorPedido("El movimiento ya fue registrado.", 409);
    }
    throw error;
  }
}
