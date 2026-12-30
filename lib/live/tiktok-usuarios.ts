import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { getDb } from "@/lib/db";

export const MAX_LIVE_TIKTOK_USUARIOS = 4;

export type LiveTikTokUsuario = {
  id: number;
  usuario: string;
  creadoEn: string;
  ultimoUsoEn: string | null;
};

export class ErrorLiveTikTok extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ErrorLiveTikTok";
    this.status = status;
  }
}

interface FilaLiveTikTok extends RowDataPacket {
  id: number;
  usuario_tiktok: string;
  creado_en: Date | string;
  ultimo_uso_en: Date | string | null;
}

const CAMPOS = "id, usuario_tiktok, creado_en, ultimo_uso_en";

function aISO(valor: Date | string | null): string | null {
  if (!valor) return null;
  if (valor instanceof Date) return valor.toISOString();
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toISOString();
}

function mapear(fila: FilaLiveTikTok): LiveTikTokUsuario {
  return {
    id: Number(fila.id),
    usuario: fila.usuario_tiktok,
    creadoEn: aISO(fila.creado_en) ?? "",
    ultimoUsoEn: aISO(fila.ultimo_uso_en),
  };
}

export function normalizarUsuarioTikTok(valor: string): string {
  return valor.trim().replace(/^@+/, "").toLowerCase();
}

export function usuarioTikTokValido(usuario: string): boolean {
  return /^[a-z0-9._]{2,24}$/.test(usuario);
}

export function parsearIdLiveTikTok(valor: string): number | null {
  if (!/^\d+$/.test(valor)) return null;
  const id = Number(valor);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function listarLiveTikTokUsuarios(): Promise<LiveTikTokUsuario[]> {
  const [filas] = await getDb().query<FilaLiveTikTok[]>(
    `SELECT ${CAMPOS}
     FROM live_tiktok_usuarios
     ORDER BY (ultimo_uso_en IS NULL) ASC, ultimo_uso_en DESC, creado_en ASC, id ASC`,
  );

  return filas.map(mapear);
}

export async function agregarLiveTikTokUsuario(
  usuario: string,
): Promise<LiveTikTokUsuario> {
  const conexion = await getDb().getConnection();

  try {
    await conexion.beginTransaction();

    const [existentes] = await conexion.query<FilaLiveTikTok[]>(
      "SELECT id, usuario_tiktok FROM live_tiktok_usuarios FOR UPDATE",
    );

    if (existentes.some((fila) => fila.usuario_tiktok === usuario)) {
      throw new ErrorLiveTikTok(
        "Este usuario de TikTok ya está guardado.",
        409,
      );
    }

    if (existentes.length >= MAX_LIVE_TIKTOK_USUARIOS) {
      throw new ErrorLiveTikTok(
        "Solo puedes guardar hasta 4 usuarios de TikTok.",
        409,
      );
    }

    const [resultado] = await conexion.execute<ResultSetHeader>(
      "INSERT INTO live_tiktok_usuarios (usuario_tiktok, ultimo_uso_en) VALUES (?, CURRENT_TIMESTAMP(3))",
      [usuario],
    );

    const [creadas] = await conexion.query<FilaLiveTikTok[]>(
      `SELECT ${CAMPOS} FROM live_tiktok_usuarios WHERE id = ?`,
      [resultado.insertId],
    );

    await conexion.commit();

    const fila = creadas[0];
    if (!fila) {
      throw new ErrorLiveTikTok("No se pudo leer el usuario guardado.", 500);
    }

    return mapear(fila);
  } catch (error) {
    await conexion.rollback().catch(() => {});

    if (error instanceof ErrorLiveTikTok) throw error;

    if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
      throw new ErrorLiveTikTok(
        "Este usuario de TikTok ya está guardado.",
        409,
      );
    }

    throw error;
  } finally {
    conexion.release();
  }
}

export async function eliminarLiveTikTokUsuario(id: number): Promise<boolean> {
  const [resultado] = await getDb().execute<ResultSetHeader>(
    "DELETE FROM live_tiktok_usuarios WHERE id = ?",
    [id],
  );

  return resultado.affectedRows > 0;
}

export async function marcarUsoLiveTikTokUsuario(id: number): Promise<boolean> {
  const [resultado] = await getDb().execute<ResultSetHeader>(
    "UPDATE live_tiktok_usuarios SET ultimo_uso_en = CURRENT_TIMESTAMP(3) WHERE id = ?",
    [id],
  );

  return resultado.affectedRows > 0;
}
