import { authFetch } from "@/lib/auth/auth-fetch";

export function abrirChatLive(username: string) {
  const eventos = new EventTarget();
  const controller = new AbortController();
  let reconexion: ReturnType<typeof setTimeout> | undefined;

  function close() {
    controller.abort();
    clearTimeout(reconexion);
  }

  async function conectar() {
    try {
      const respuesta = await authFetch(`/api/tiktok-live?username=${encodeURIComponent(username)}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      if (respuesta.status === 401 || respuesta.status === 403) {
        eventos.dispatchEvent(new MessageEvent("live-error", {
          data: JSON.stringify({ message: "No se pudo verificar el acceso al chat." }),
        }));
        close();
        return;
      }
      if (!respuesta.ok || !respuesta.body) throw new Error("El chat no está disponible.");

      const reader = respuesta.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      try {
        while (!controller.signal.aborted) {
          const lectura = await reader.read();
          if (lectura.done) break;
          buffer += lectura.value;
          let fin = buffer.indexOf("\n\n");
          while (fin !== -1 && !controller.signal.aborted) {
            const lineas = buffer.slice(0, fin).split("\n");
            buffer = buffer.slice(fin + 2);
            const tipo = lineas.find((linea) => linea.startsWith("event: "))?.slice(7);
            const datos = lineas.find((linea) => linea.startsWith("data: "))?.slice(6);
            if (tipo && datos) eventos.dispatchEvent(new MessageEvent(tipo, { data: datos }));
            fin = buffer.indexOf("\n\n");
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch {
      // El estado de desconexión y el reintento también cubren los errores de red.
    }
    if (!controller.signal.aborted) {
      eventos.dispatchEvent(new Event("error"));
      reconexion = setTimeout(conectar, 3000);
    }
  }

  void conectar();
  return { addEventListener: eventos.addEventListener.bind(eventos), close };
}
