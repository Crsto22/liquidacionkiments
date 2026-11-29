import type { NextRequest } from "next/server";
import { EventType, TikTokLiveClient } from "piratetok-live-js";
import protobuf from "protobufjs";

type ImagePayload = {
  urlList?: string[];
  url_list?: string[];
};

type ChatPayload = {
  content?: string;
  user?: {
    nickname?: string;
    uniqueId?: string;
    avatarThumb?: ImagePayload;
    avatarMedium?: ImagePayload;
    avatarLarge?: ImagePayload;
  };
};

type RoomUserSeqPayload = {
  viewerCount?: string | number;
  totalUser?: string | number;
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

function primerAvatar(...imagenes: (ImagePayload | undefined)[]) {
  for (const imagen of imagenes) {
    const url = imagen?.urlList?.[0] ?? imagen?.url_list?.[0];
    if (url) return url;
  }

  return "";
}

export async function GET(request: NextRequest) {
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

        send("chat", {
          user: data.user?.nickname ?? data.user?.uniqueId ?? "Anónimo",
          avatar: primerAvatar(
            data.user?.avatarThumb,
            data.user?.avatarMedium,
            data.user?.avatarLarge,
          ),
          comment,
          time: new Date().toLocaleTimeString("es-PE", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
      });

      client.on(EventType.roomUserSeq, (raw) => {
        const data = raw as RoomUserSeqPayload;
        const viewerCount = Number(data.viewerCount ?? 0);
        const totalUser = Number(data.totalUser ?? 0);
        const count =
          Number.isFinite(viewerCount) && viewerCount > 0
            ? viewerCount
            : Number.isFinite(totalUser)
              ? totalUser
              : 0;

        if (count < 0) return;

        send("viewers", {
          count,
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
            avatar: primerAvatar(
              decoded.user?.avatarThumb,
              decoded.user?.avatarMedium,
              decoded.user?.avatarLarge,
            ),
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

      request.signal.addEventListener("abort", finish);

      client
        .connect()
        .then(() => {
          send("status", { status: "connected", username });
        })
        .catch((error: unknown) => {
          send("live-error", {
            message:
              error instanceof Error
                ? error.message
                : "No se pudo conectar al live de TikTok.",
          });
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
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
