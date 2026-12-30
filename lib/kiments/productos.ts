import type { RowDataPacket } from "mysql2/promise";
import { getKimentsDb } from "@/lib/kiments-db";

export type ProductoCatalogo = {
  id: number;
  nombre: string;
  slug: string;
  precio: number;
  imagen: string;
  color: string;
};

interface FilaVarianteDisponible extends RowDataPacket {
  idProducto: number;
  nombre: string;
  slug: string | null;
  imagenGlobalThumb: string | null;
  imagenGlobal: string | null;
  idColor: number | null;
  color: string | null;
  precio: string | number;
  precioOferta: string | number | null;
  ofertaInicio: Date | string | null;
  ofertaFin: Date | string | null;
}

interface FilaImagenProducto extends RowDataPacket {
  idProducto: number;
  idColor: number;
  color: string | null;
  url: string | null;
  urlThumb: string | null;
  esPrincipal: number | null;
  orden: number | null;
}

function baseStorage() {
  return (
    process.env.KIMENTS_STORAGE_PUBLIC_URL?.trim().replace(/\/+$/, "") ||
    "https://storage.kiments.com.pe"
  );
}

function normalizarImagen(valor: string | null | undefined): string | null {
  const url = valor?.trim();
  if (!url) return null;

  const base = baseStorage();

  if (url.startsWith("/storage/")) {
    return `${base}/${url.slice("/storage/".length)}`;
  }

  if (url.startsWith("http://") || url.startsWith("https://")) {
    try {
      const parsed = new URL(url);
      const hostBase = new URL(base).hostname;
      if (
        parsed.pathname.startsWith("/storage/") &&
        parsed.hostname !== hostBase
      ) {
        return `${base}/${parsed.pathname.slice("/storage/".length)}`;
      }
    } catch {
      // Si no es una URL válida, se devuelve tal cual.
    }
    return url;
  }

  return `${base}/${url.replace(/^\/+/, "")}`;
}

function ofertaActiva(
  fila: FilaVarianteDisponible,
  ahora: number,
): boolean {
  if (fila.precioOferta === null || fila.precioOferta === undefined) {
    return false;
  }

  const inicio = fila.ofertaInicio ? new Date(fila.ofertaInicio).getTime() : null;
  const fin = fila.ofertaFin ? new Date(fila.ofertaFin).getTime() : null;

  if (inicio !== null && Number.isFinite(inicio) && inicio > ahora) {
    return false;
  }
  if (fin !== null && Number.isFinite(fin) && fin < ahora) {
    return false;
  }

  return true;
}

function precioVigente(fila: FilaVarianteDisponible, ahora: number) {
  const precio = Number(fila.precio ?? 0);
  if (!ofertaActiva(fila, ahora)) return precio;
  const oferta = Number(fila.precioOferta ?? 0);
  return oferta > 0 ? oferta : precio;
}

export async function listarProductosDisponiblesKiments(): Promise<
  ProductoCatalogo[]
> {
  const db = getKimentsDb();

  const [variantes] = await db.query<FilaVarianteDisponible[]>(
    `SELECT
       p.producto_id AS idProducto,
       p.nombre,
       p.slug,
       p.imagen_global_thumb_url AS imagenGlobalThumb,
       p.imagen_global_url AS imagenGlobal,
       v.color_id AS idColor,
       c.nombre AS color,
       v.precio,
       v.precio_oferta AS precioOferta,
       v.oferta_inicio AS ofertaInicio,
       v.oferta_fin AS ofertaFin,
       SUM(ss.cantidad) AS stock
     FROM producto p
     INNER JOIN producto_variante v
       ON v.producto_id = p.producto_id
      AND v.deleted_at IS NULL
      AND v.estado = 'ACTIVO'
      AND v.activo = 1
     LEFT JOIN colores c
       ON c.color_id = v.color_id
      AND c.deleted_at IS NULL
     INNER JOIN sucursal_stock ss
       ON ss.id_producto_variante = v.id_producto_variante
      AND ss.cantidad > 0
     INNER JOIN sucursal s
       ON s.id_sucursal = ss.id_sucursal
      AND s.deleted_at IS NULL
      AND s.activo = 1
     WHERE p.deleted_at IS NULL
       AND p.estado = 'ACTIVO'
       AND p.activo = 1
     GROUP BY
       p.producto_id, p.nombre, p.slug,
       p.imagen_global_thumb_url, p.imagen_global_url,
       v.id_producto_variante, v.color_id, c.nombre,
       v.precio, v.precio_oferta, v.oferta_inicio, v.oferta_fin
     ORDER BY p.producto_id DESC`,
  );

  if (variantes.length === 0) return [];

  const [imagenes] = await db.query<FilaImagenProducto[]>(
    `SELECT
       pci.producto_id AS idProducto,
       pci.color_id AS idColor,
       c.nombre AS color,
       pci.url,
       pci.url_thumb AS urlThumb,
       pci.es_principal AS esPrincipal,
       pci.orden
     FROM producto_color_imagen pci
     INNER JOIN producto p
       ON p.producto_id = pci.producto_id
      AND p.deleted_at IS NULL
      AND p.estado = 'ACTIVO'
      AND p.activo = 1
     LEFT JOIN colores c
       ON c.color_id = pci.color_id
      AND c.deleted_at IS NULL
     WHERE pci.deleted_at IS NULL
       AND pci.activo = 1
     ORDER BY
       pci.producto_id ASC,
       pci.es_principal DESC,
       pci.orden ASC,
       pci.id_color_imagen ASC`,
  );

  const imagenesPorProducto = new Map<number, FilaImagenProducto[]>();
  for (const imagen of imagenes) {
    const lista = imagenesPorProducto.get(imagen.idProducto) ?? [];
    lista.push(imagen);
    imagenesPorProducto.set(imagen.idProducto, lista);
  }

  const ahora = Date.now();
  const productos = new Map<number, ProductoCatalogo>();

  for (const fila of variantes) {
    const existente = productos.get(fila.idProducto);
    const precio = precioVigente(fila, ahora);
    const imagenesProducto = imagenesPorProducto.get(fila.idProducto) ?? [];

    if (existente) {
      if (precio > 0 && (existente.precio <= 0 || precio < existente.precio)) {
        existente.precio = precio;
      }
      continue;
    }

    const imagen =
      imagenesProducto.find(
        (item) => item.idColor === fila.idColor && normalizarImagen(item.urlThumb ?? item.url),
      ) ??
      imagenesProducto.find((item) => normalizarImagen(item.urlThumb ?? item.url)) ??
      null;

    const urlImagen =
      normalizarImagen(imagen?.urlThumb ?? imagen?.url) ??
      normalizarImagen(fila.imagenGlobalThumb) ??
      normalizarImagen(fila.imagenGlobal);

    productos.set(fila.idProducto, {
      id: fila.idProducto,
      nombre: fila.nombre,
      slug: fila.slug ?? "",
      precio,
      imagen: urlImagen ?? "",
      color: imagen?.color ?? fila.color ?? "",
    });
  }

  return [...productos.values()];
}
