import { AwsClient } from "aws4fetch";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { getDb } from "@/lib/db";

const maximoBytes = 128 * 1024;
const dominiosAvatar = ["tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn-eu.com", "ibytedtos.com"];
const maximoUrls = 6;

function rutaCliente(id: string) {
  if (!/^[1-9]\d{0,19}$/.test(id) || BigInt(id) > BigInt("18446744073709551615")) return null;
  return `clientes/${id}.avatar`;
}

function rutaEnDisco(ruta: string) {
  return resolve(process.env.LIQUIDACIONES_STORAGE_DIR?.trim() || "storage", ruta);
}

function configurarR2() {
  const cuenta = process.env.LIQUIDACIONES_R2_ACCOUNT_ID?.trim();
  const bucket = process.env.LIQUIDACIONES_R2_BUCKET?.trim();
  const accessKeyId = process.env.LIQUIDACIONES_R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.LIQUIDACIONES_R2_SECRET_ACCESS_KEY?.trim();
  if (!cuenta || !bucket || !accessKeyId || !secretAccessKey) return null;
  if (!/^[a-f0-9]{32}$/i.test(cuenta) || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) {
    throw new Error("La cuenta o el bucket de Cloudflare R2 no son válidos.");
  }
  return {
    cliente: new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: 0 }),
    origen: "https://" + cuenta + ".r2.cloudflarestorage.com/" + bucket + "/",
  };
}

function origenAvatar(valor: string) {
  try {
    const url = new URL(valor);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !dominiosAvatar.some((dominio) => url.hostname === dominio || url.hostname.endsWith("." + dominio))) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

export function urlsFotoTikTok(candidatas: readonly unknown[]) {
  return [...new Set(candidatas.filter((url): url is string =>
    typeof url === "string" && url.length <= 4096 && origenAvatar(url) !== null,
  ))].slice(0, maximoUrls);
}

const fotosRecientesTikTok = new Map<string, { urls: string[]; vence: number }>();

export function fotosRecientesDeTikTok(tiktokId: string) {
  const anterior = fotosRecientesTikTok.get(tiktokId);
  if (!anterior) return [];
  if (anterior.vence > Date.now()) return anterior.urls;
  fotosRecientesTikTok.delete(tiktokId);
  return [];
}

// El ID del perfil permite reutilizar su miniatura aunque un comentario posterior no la traiga.
export function recordarFotosTikTok(tiktokId: string, candidatas: readonly string[]) {
  const urls = urlsFotoTikTok([...candidatas, ...fotosRecientesDeTikTok(tiktokId)]);
  if (candidatas.length && urls.length) {
    fotosRecientesTikTok.delete(tiktokId);
    fotosRecientesTikTok.set(tiktokId, { urls, vence: Date.now() + 5 * 60 * 1000 });
    if (fotosRecientesTikTok.size > 600) {
      const primera = fotosRecientesTikTok.keys().next().value;
      if (primera) fotosRecientesTikTok.delete(primera);
    }
  }
  return urls;
}

function tipoFoto(bytes: Buffer) {
  if (bytes.length >= 16 && bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP" &&
      ["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("ascii", 12, 16))) return "image/webp";
  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return "image/png";
  }
  if (bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  return null;
}

async function solicitarFoto(url: URL, signal: AbortSignal): Promise<Response | null> {
  for (let intento = 0; intento < 3; intento++) {
    const respuesta = await fetch(url, {
      headers: { Accept: "image/webp,image/png,image/jpeg,*/*;q=0.5" },
      redirect: "manual", signal, cache: "no-store",
    });
    if (![301, 302, 303, 307, 308].includes(respuesta.status)) return respuesta;

    await respuesta.body?.cancel();
    const destino = respuesta.headers.get("Location");
    if (!destino) return null;
    const redirigida = origenAvatar(new URL(destino, url).href);
    if (!redirigida) return null;
    url = redirigida;
  }
  return null;
}

async function descargarFoto(url: URL, signal: AbortSignal) {
  const respuesta = await solicitarFoto(url, signal);
  if (!respuesta) return null;
  if (!respuesta.ok || !respuesta.body || Number(respuesta.headers.get("content-length")) > maximoBytes) {
    await respuesta.body?.cancel();
    return null;
  }

  const reader = respuesta.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const lectura = await reader.read();
      if (lectura.done) break;
      total += lectura.value.byteLength;
      if (total > maximoBytes) {
        await reader.cancel();
        return null;
      }
      partes.push(lectura.value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = Buffer.concat(partes, total);
  const tipo = tipoFoto(bytes);
  return tipo ? { bytes, tipo } : null;
}

async function descargarFotoTikTok(candidatas: readonly string[]) {
  const limite = AbortSignal.timeout(6500);
  for (const candidata of urlsFotoTikTok(candidatas)) {
    if (limite.aborted) break;
    const url = origenAvatar(candidata);
    if (!url) continue;
    const foto = await descargarFoto(url, AbortSignal.any([limite, AbortSignal.timeout(2200)]))
      .catch(() => null);
    if (foto) return foto;
  }
  return null;
}

async function leerFotoLocal(ruta: string) {
  try {
    // Las fotos antiguas se leen del volumen montado durante la ejecución.
    const bytes = await readFile(/* turbopackIgnore: true */ rutaEnDisco(ruta));
    const tipo = bytes.length <= maximoBytes ? tipoFoto(bytes) : null;
    return tipo ? { bytes, tipo } : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

type FilaFoto = RowDataPacket & { foto_ruta: string | null };
type ClienteFoto = FilaFoto & { id: string };

async function guardarFoto(cliente: ClienteFoto, tiktokId: string, candidatas: readonly string[]) {
  const { id, foto_ruta: rutaAnterior } = cliente;
  const rutaLocal = rutaCliente(id);
  if (!rutaLocal) return false;
  const clave = "liquidaciones/" + rutaLocal;
  if (rutaAnterior === clave) return true;
  if (rutaAnterior && rutaAnterior !== rutaLocal) return false;
  const r2 = configurarR2();
  if (!r2) return false;

  const fotoLocal = rutaAnterior === rutaLocal ? await leerFotoLocal(rutaLocal) : null;
  const foto = fotoLocal ?? await descargarFotoTikTok(candidatas);
  if (!foto) return false;

  const cuerpo = new Uint8Array(foto.bytes);
  const firmada = await r2.cliente.sign(r2.origen + clave, {
    method: "PUT",
    headers: {
      "Content-Type": foto.tipo,
      "If-None-Match": "*",
    },
    body: cuerpo,
    aws: { allHeaders: true },
  });
  // Una repetición con la misma clave es segura si el primer PUT llegó a R2.
  const limiteSubida = AbortSignal.timeout(6000);
  for (let intento = 0; ; intento++) {
    const respuesta = await fetch(firmada.url, {
      method: firmada.method,
      headers: firmada.headers,
      body: cuerpo,
      redirect: "error",
      signal: AbortSignal.any([limiteSubida, AbortSignal.timeout(3000)]),
    }).catch((error: unknown) => {
      if (intento > 0 || limiteSubida.aborted) throw error;
      return null;
    });
    if (!respuesta) continue;
    await respuesta.body?.cancel();
    if (respuesta.ok || respuesta.status === 412) break;
    if (intento === 0 && (respuesta.status === 429 || respuesta.status >= 500)) continue;
    throw new Error("Cloudflare R2 rechazó la escritura (" + respuesta.status + ").");
  }

  await getDb().execute(
    "UPDATE clientes SET foto_ruta = ? WHERE id = CAST(? AS UNSIGNED) AND tiktok_id = ? AND foto_ruta <=> ?",
    [clave, id, tiktokId, rutaAnterior],
  );
  return true;
}

export async function guardarFotoCliente(id: string, tiktokId: string, candidatas: readonly string[]) {
  if (!rutaCliente(id)) return false;
  const [[cliente]] = await getDb().execute<ClienteFoto[]>(
    "SELECT CAST(id AS CHAR) AS id, foto_ruta FROM clientes WHERE id = CAST(? AS UNSIGNED) AND tiktok_id = ?",
    [id, tiktokId],
  );
  return cliente ? guardarFoto(cliente, tiktokId, candidatas) : false;
}

const intentosChat = new Map<string, { tarea: Promise<string | null>; hasta: number }>();
const colaFotosChat: (() => void)[] = [];
let descargasChatActivas = 0;

export function recuperarFotoDesdeChat(tiktokId: string, candidatas: readonly string[]) {
  const ahora = Date.now();
  const anterior = intentosChat.get(tiktokId);
  if (anterior && anterior.hasta > ahora) return anterior.tarea;
  if (!candidatas.length || colaFotosChat.length >= 32) return Promise.resolve(null);

  if (intentosChat.size >= 1000) {
    for (const [id, intento] of intentosChat) {
      if (intento.hasta <= ahora) intentosChat.delete(id);
    }
    if (intentosChat.size >= 1000) return Promise.resolve(null);
  }

  const tarea = new Promise<string | null>((resolver) => {
    async function recuperar() {
      descargasChatActivas++;
      try {
        const [[cliente]] = await getDb().execute<ClienteFoto[]>(
          `SELECT CAST(id AS CHAR) AS id, foto_ruta FROM clientes
           WHERE tiktok_id = ? AND (foto_ruta IS NULL OR foto_ruta = CONCAT('clientes/',id,'.avatar'))`,
          [tiktokId],
        );
        resolver(cliente && await guardarFoto(cliente, tiktokId, candidatas) ? cliente.id : null);
      } catch (error) {
        console.warn("No se pudo recuperar la foto desde Live.", error instanceof Error ? error.name : "Error");
        resolver(null);
      } finally {
        descargasChatActivas--;
        intentosChat.set(tiktokId, { tarea: Promise.resolve(null), hasta: Date.now() + 30000 });
        colaFotosChat.shift()?.();
      }
    }
    if (descargasChatActivas < 4) void recuperar();
    else colaFotosChat.push(() => { void recuperar(); });
  });
  intentosChat.set(tiktokId, { tarea, hasta: Infinity });
  return tarea;
}

export async function leerFotoCliente(id: string, signal: AbortSignal) {
  const rutaLocal = rutaCliente(id);
  if (!rutaLocal) return null;
  const [filas] = await getDb().execute<FilaFoto[]>(
    "SELECT foto_ruta FROM clientes WHERE id = CAST(? AS UNSIGNED)",
    [id],
  );
  const ruta = filas[0]?.foto_ruta;
  if (ruta === rutaLocal) {
    const foto = await leerFotoLocal(rutaLocal);
    return foto ? { cuerpo: new Uint8Array(foto.bytes), tipo: foto.tipo } : null;
  }
  if (ruta !== "liquidaciones/" + rutaLocal) return null;

  const r2 = configurarR2();
  if (!r2) return null;
  const respuesta = await r2.cliente.fetch(r2.origen + ruta, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    redirect: "error",
    cache: "no-store",
  });
  if (!respuesta.ok) {
    await respuesta.body?.cancel();
    if (respuesta.status === 404) return null;
    throw new Error("Cloudflare R2 rechazó la lectura (" + respuesta.status + ").");
  }
  const tipo = respuesta.headers.get("Content-Type");
  if (!respuesta.body || !tipo || !["image/webp", "image/png", "image/jpeg"].includes(tipo)) {
    await respuesta.body?.cancel();
    return null;
  }
  return { cuerpo: respuesta.body, tipo };
}
