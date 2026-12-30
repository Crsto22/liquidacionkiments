import { authFetch } from "@/lib/auth/auth-fetch";
import type { ArchivoComprobante } from "@/lib/facturacion-types";

export async function descargarComprobante(id: string, tipo: ArchivoComprobante) {
  const parametros = new URLSearchParams({ comprobante: id, archivo: tipo });
  const extensiones = { xml: ".xml", cdr: ".zip", pdf: ".pdf", ticket: "-ticket.pdf" };
  await descargar(`/api/facturacion?${parametros}`, `comprobante${extensiones[tipo]}`);
}

export async function descargarConstanciaBaja(comprobante: string, baja: string, archivo: "xml" | "cdr") {
  const parametros = new URLSearchParams({ comprobante, baja, archivo });
  await descargar(`/api/facturacion/baja?${parametros}`, archivo === "xml" ? "baja.xml" : "baja.zip");
}

async function descargar(ruta: string, nombreAlternativo: string) {
  const respuesta = await authFetch(ruta, { cache: "no-store" });
  if (!respuesta.ok) {
    const error = await respuesta.json().catch(() => null);
    throw new Error(error?.message ?? "No se pudo descargar el comprobante.");
  }

  const nombre = respuesta.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/i)?.[1];
  const url = URL.createObjectURL(await respuesta.blob());
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre ?? nombreAlternativo;
  enlace.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
