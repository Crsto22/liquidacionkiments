export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { iniciarRevisionSunat } = await import("@/lib/notificaciones-sunat-worker");
    iniciarRevisionSunat();
  }
}
