import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { recordarFotosTikTok, recuperarFotoDesdeChat, urlsFotoTikTok } from "@/lib/clientes-foto";
import { EventType, TikTokLiveClient } from "piratetok-live-js";
import protobuf from "protobufjs";

type ImagePayload = {
  urlList?: string[];
  url_list?: string[];
};

type ChatPayload = {
  content?: string;
  common?: { roomId?: string; msgId?: string };
  user?: {
    id?: string;
    nickname?: string;
    uniqueId?: string;
    avatarThumb?: ImagePayload | string;
    avatarMedium?: ImagePayload | string;
    avatarLarge?: ImagePayload | string;
  };
};

type RoomUserSeqPayload = {
  common?: { roomId?: string };
  viewerCount?: string | number;
  popStr?: string;
};

type RoomPinPayload = {
  pinnedMessage?: string;
  originalMsgType?: string;
};

type PinnedChatPayload = {
  user?: ChatPayload["user"];
  content?: string;
};

const pinRoot = new protobuf.Root();

const PinImage = new protobuf.Type("Image").add(
  new protobuf.Field("urlList", 1, "string", "repeated"),
);

const PinUser = new protobuf.Type("User")
  .add(new protobuf.Field("nickname", 3, "string"))
  .add(new protobuf.Field("uniqueId", 38, "string"))
  .add(new protobuf.Field("avatarThumb", 9, "Image"))
  .add(new protobuf.Field("avatarMedium", 10, "Image"))
  .add(new protobuf.Field("avatarLarge", 11, "Image"));

const PinChatMessage = new protobuf.Type("WebcastChatMessage")
  .add(new protobuf.Field("user", 2, "User"))
  .add(new protobuf.Field("content", 3, "string"));

pinRoot.add(PinImage);
pinRoot.add(PinUser);
pinRoot.add(PinChatMessage);

const PinChatType = pinRoot.lookupType("WebcastChatMessage");

function avatares(...imagenes: (ImagePayload | string | undefined)[]) {
  return urlsFotoTikTok(imagenes.flatMap((imagen) =>
    typeof imagen === "string" ? [imagen] : [...(imagen?.urlList ?? []), ...(imagen?.url_list ?? [])],
  ));
}

function identificador(value: unknown): string | undefined {
  return typeof value === "string" && /^[1-9]\d{0,19}$/.test(value) ? value : undefined;
}

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  const username = (request.nextUrl.searchParams.get("username") ?? "kiments.2")
    .replace(/^@/, "")
    .trim();

  if (!username) {
    return new Response("Falta el usuario de TikTok", { status: 400 });
  }

  const encoder = new TextEncoder();
  const client = new TikTokLiveClient(username);

  let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const send = (event: string, payload: unknown) => {
    if (closed || !controllerRef) return;
    try {
      controllerRef.enqueue(
        encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`),
      );
    } catch {
      // El navegador ya cerró la conexión.
    }
  };

  const finish = () => {
    if (closed) return;
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    try {
      client.disconnect();
    } catch {
      // La conexión ya estaba cerrada.
    }
    try {
      controllerRef?.close();
    } catch {
      // El stream ya estaba cerrado.
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;
      let salaConfirmada: string | undefined;

      heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          finish();
        }
      }, 15000);

      client.on(EventType.chat, (raw) => {
        const data = raw as ChatPayload;
        const comment = (data.content ?? "").trim();
        if (!comment) return;

        const roomId = identificador(data.common?.roomId) ?? salaConfirmada;
        const msgId = identificador(data.common?.msgId);
        const tiktokId = identificador(data.user?.id);
        const candidatas = avatares(data.user?.avatarThumb, data.user?.avatarMedium, data.user?.avatarLarge);
        const fotos = tiktokId ? recordarFotosTikTok(tiktokId, candidatas) : candidatas;
        send("chat", {
          user: data.user?.nickname?.trim() || "Anónimo",
          tiktokId,
          roomId,
          comentarioId: roomId && msgId ? roomId + ":" + msgId : undefined,
          avatar: fotos[0],
          fotos,
          comment,
          time: new Date().toLocaleTimeString("es-PE", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
        if (tiktokId && fotos.length) {
          void recuperarFotoDesdeChat(tiktokId, fotos).then((clienteId) => {
            if (clienteId) send("foto-cliente", { clienteId });
          });
        }
      });

      client.on(EventType.roomUserSeq, (raw) => {
        const data = raw as RoomUserSeqPayload;
        const roomId = identificador(data.common?.roomId) ?? salaConfirmada;
        if (!roomId || roomId !== salaConfirmada || data.viewerCount == null || data.viewerCount === "") return;
        const count = Number(data.viewerCount);
        if (!Number.isFinite(count) || count < 0) return;

        send("viewers", {
          count,
          roomId,
          label: typeof data.popStr === "string" ? data.popStr : "",
        });
      });

      client.on(EventType.roomPin, (raw) => {
        const data = raw as RoomPinPayload;
        const tipo = data.originalMsgType;

        if (
          !data.pinnedMessage ||
          (tipo && tipo !== "WebcastChatMessage")
        ) {
          send("pin-clear", {});
          return;
        }

        try {
          const bytes = Buffer.from(data.pinnedMessage, "base64");
          const decoded = PinChatType.toObject(
            PinChatType.decode(bytes),
            { json: true },
          ) as PinnedChatPayload;
          const comment = (decoded.content ?? "").trim();

          if (!comment) {
            send("pin-clear", {});
            return;
          }

          send("pin", {
            user:
              decoded.user?.nickname ??
              decoded.user?.uniqueId ??
              "Anónimo",
            avatar: avatares(
              decoded.user?.avatarThumb,
              decoded.user?.avatarMedium,
              decoded.user?.avatarLarge,
            )[0],
            comment,
            time: new Date().toLocaleTimeString("es-PE", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          });
        } catch {
          send("pin-clear", {});
        }
      });

      client.on(EventType.liveEnded, () => {
        send("status", { status: "ended" });
        finish();
      });

      client.on(EventType.disconnected, () => {
        send("status", { status: "disconnected" });
        finish();
      });

      if (request.signal.aborted) {
        finish();
        return;
      }
      request.signal.addEventListener("abort", finish, { once: true });

      client
        .connect()
        .then((roomId) => {
          salaConfirmada = identificador(roomId);
          send("status", { status: "connected", username, roomId: salaConfirmada });
        })
        .catch((error: unknown) => {
          const esLiveFinalizado =
            error instanceof Error &&
            (error.name === "HostNotOnlineError" ||
              error.message.toLowerCase().includes("not currently live"));

          if (esLiveFinalizado) {
            send("status", { status: "ended", reason: "not-live" });
          } else {
            const mensajeError = error instanceof Error ? error.message : "";
            const mensajeEnMinusculas = mensajeError.toLowerCase();

            let mensaje = "No se pudo conectar al live de TikTok.";
            let codigo = "connection-error";

            if (
              error instanceof Error &&
              (error.name === "UserNotFoundError" ||
                mensajeEnMinusculas.includes("does not exist"))
            ) {
              mensaje = "Este usuario no existe en TikTok.";
              codigo = "user-not-found";
            } else if (
              error instanceof Error &&
              (error.name === "TikTokBlockedError" ||
                mensajeEnMinusculas.includes("tiktok blocked"))
            ) {
              mensaje =
                "TikTok bloqueó la conexión. Intenta nuevamente en unos minutos.";
            }

            send("live-error", { message: mensaje, code: codigo });
          }
          finish();
        });
    },
    cancel() {
      finish();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
