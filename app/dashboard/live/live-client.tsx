"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import DotField from "@/components/kokonutui/dot-field";
import DrapeBackground from "@/components/kokonutui/drape-background";
import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { authFetch } from "@/lib/auth/auth-fetch";
import { toast } from "@/lib/toast";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { FotoCliente } from "@/components/foto-cliente";
import { AnularPedidosDialog, sePuedeAnularPedido } from "@/components/anular-pedidos-dialog";
import { useFormularioPedido } from "@/components/formulario-pedido";
import LiveMetricsPanel from "@/components/live/live-metrics-panel";
import { usePedidos } from "@/lib/pedidos-provider";
import type { EstadoPedido, Pedido } from "@/lib/pedidos-types";
import { abrirChatLive } from "@/lib/live/chat-stream";
import { claveSalaLive, useMetricasLive } from "@/lib/live/use-metricas-live";
import { contarPedidosHoyPorSala } from "@/lib/live/conteo-pedidos";
import {
  AlertTriangle,
  ArrowDown,
  ChevronDown,
  CloudX,
  Danger,
  Eye,
  Pin,
  Plus,
  Receipt5,
  Refresh,
  Search,
  Trash,
  WifiOff,
  X,
} from "reicon-react";

const money = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  maximumFractionDigits: 0,
});

const MAX_LIVES_GUARDADOS = 4;

type LiveTikTokGuardado = { id: number; usuario: string };

type LiveTikTokApi = {
  id: number;
  usuario: string;
  creadoEn: string;
  ultimoUsoEn: string | null;
};

function normalizarUsuarioLive(valor: string) {
  return valor.trim().replace(/^@+/, "").toLowerCase();
}

function usuarioLiveValido(usuario: string) {
  return /^[a-z0-9._]{2,24}$/.test(usuario);
}

const avatarColors = [
  {
    avatar: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
    text: "text-rose-600 dark:text-rose-400",
  },
  {
    avatar: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    text: "text-blue-600 dark:text-blue-400",
  },
  {
    avatar: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  {
    avatar: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
    text: "text-violet-600 dark:text-violet-400",
  },
  {
    avatar: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    text: "text-amber-600 dark:text-amber-400",
  },
  {
    avatar: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    text: "text-sky-600 dark:text-sky-400",
  },
];

function colorAvatar(usuario: string) {
  let hash = 0;

  for (const char of usuario.trim().toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }

  return avatarColors[Math.abs(hash) % avatarColors.length];
}

const palabrasIgnoradas = new Set([
  "hola",
  "holaa",
  "holi",
  "buenas",
  "buenos",
  "dias",
  "tardes",
  "noches",
  "como",
  "estas",
  "estan",
  "que",
  "quien",
  "cual",
  "cuando",
  "donde",
  "porque",
  "por",
  "para",
  "con",
  "sin",
  "los",
  "las",
  "una",
  "uno",
  "unos",
  "unas",
  "del",
  "al",
  "el",
  "la",
  "de",
  "en",
  "mi",
  "me",
  "te",
  "se",
  "su",
  "tu",
  "yo",
  "nosotros",
  "nosotras",
  "ustedes",
  "ellos",
  "ellas",
  "este",
  "esta",
  "esto",
  "estos",
  "estas",
  "ese",
  "esa",
  "eso",
  "esos",
  "esas",
  "son",
  "soy",
  "eres",
  "somos",
  "estoy",
  "estamos",
  "tiene",
  "tienen",
  "tengo",
  "hay",
  "si",
  "no",
  "pero",
  "mas",
  "menos",
  "muy",
  "bien",
  "mal",
  "gracias",
  "porfa",
  "porfavor",
  "favor",
  "talla",
  "tallas",
  "precio",
  "precios",
  "cuanto",
  "cuesta",
  "sale",
  "vale",
  "queda",
  "quedan",
  "color",
  "colores",
  "modelo",
  "modelos",
  "conjunto",
  "conjuntos",
  "blazer",
  "pantalon",
  "pantalones",
  "vestido",
  "vestidos",
  "casaca",
  "chompa",
  "polo",
  "short",
  "falda",
  "enterizo",
  "enterizos",
  "stock",
  "pedido",
  "pedidos",
  "informe",
  "informes",
  "info",
  "whatsapp",
  "wsp",
  "numero",
  "celular",
  "delivery",
  "envio",
  "envios",
  "pago",
  "pagos",
  "yape",
  "plin",
  "transferencia",
  "tarjeta",
  "efectivo",
  "llevo",
  "quiero",
  "quisiera",
  "necesito",
  "busco",
  "vende",
  "venden",
  "comprar",
  "compra",
  "compro",
  "llevar",
  "ultimo",
  "ultima",
  "ultimos",
  "ultimas",
  "primera",
  "primero",
  "segunda",
  "segundo",
  "tercera",
  "tercero",
  "jaja",
  "jajaja",
  "jajajaja",
  "jsjs",
  "sii",
  "siii",
  "noo",
  "dale",
  "oka",
  "okay",
  "ok",
  "buen",
  "buena",
  "lindo",
  "linda",
  "bonito",
  "bonita",
  "hermoso",
  "hermosa",
  "calidad",
  "grande",
  "mediano",
  "oferta",
  "ofertas",
  "rebaja",
  "promo",
  "promocion",
  "sorteo",
  "live",
  "vivo",
  "directo",
  "dime",
  "dame",
  "manda",
  "pasame",
  "senor",
  "senora",
  "amigo",
  "amiga",
]);

function normalizarTexto(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function palabrasDeMensaje(texto: string) {
  const limpio = normalizarTexto(texto)
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/@[\p{L}\p{N}_.]+/gu, " ")
    .replace(/\d{3,}/g, " ")
    .replace(/[^\p{L}\s]/gu, " ");

  return new Set(
    limpio
      .split(/\s+/)
      .filter(
        (palabra) =>
          palabra.length >= 3 && !palabrasIgnoradas.has(palabra),
      ),
  );
}

type IdentidadChat = {
  id: string;
  user: string;
  tiktokId?: string;
  comentarioId?: string;
  roomId?: string;
  avatar?: string;
  fotos?: string[];
};

function claveUsuarioChat(mensaje: IdentidadChat) {
  return mensaje.tiktokId ?? "nombre:" + mensaje.user.trim().toLowerCase();
}

type Ganador = IdentidadChat & {
  initials: string;
  codigo: string;
};

type DeteccionSorteo = {
  palabra: string;
  ganadores: Ganador[];
};

type RondaSorteo = {
  id: string;
  palabra: string;
  ganadores: Ganador[];
  abierta: boolean;
};

const posicionesEstilos: Record<number, string> = {
  1: "bg-amber-500 text-white",
  2: "bg-zinc-400 text-white",
  3: "bg-orange-600 text-white",
};

const MIN_USUARIOS_PARA_ACTIVAR_PALABRA = 3;

function detectarSorteos(
  mensajes: ChatMessage[],
  cortes: Map<string, number>,
) {
  const porPalabra = new Map<
    string,
    {
      mensajes: ChatMessage[];
      usuarios: Set<string>;
      gatillo: number;
    }
  >();

  mensajes.forEach((mensaje, index) => {
    if (!extraerCodigo(mensaje.message)) return;

    const usuario = claveUsuarioChat(mensaje);

    for (const palabra of palabrasDeMensaje(mensaje.message)) {
      const corte = cortes.get(palabra) ?? 0;
      if (mensaje.creadoEn <= corte) continue;

      let registro = porPalabra.get(palabra);

      if (!registro) {
        registro = { mensajes: [], usuarios: new Set(), gatillo: -1 };
        porPalabra.set(palabra, registro);
      }

      registro.mensajes.push(mensaje);
      registro.usuarios.add(usuario);

      if (registro.usuarios.size === MIN_USUARIOS_PARA_ACTIVAR_PALABRA && registro.gatillo === -1) {
        registro.gatillo = index;
      }
    }
  });

  return [...porPalabra.entries()]
    .filter(([, registro]) => registro.usuarios.size >= MIN_USUARIOS_PARA_ACTIVAR_PALABRA)
    .sort((a, b) => a[1].gatillo - b[1].gatillo)
    .map(([palabra, registro]): DeteccionSorteo => {
      const usuariosVistos = new Set<string>();
      const ganadores: Ganador[] = [];

      for (const mensaje of registro.mensajes) {
        const usuario = claveUsuarioChat(mensaje);
        if (usuariosVistos.has(usuario)) continue;
        usuariosVistos.add(usuario);

        const codigo = extraerCodigo(mensaje.message);
        if (!codigo) continue;

        ganadores.push({
          id: mensaje.id,
          user: mensaje.user,
          tiktokId: mensaje.tiktokId,
          comentarioId: mensaje.comentarioId,
          roomId: mensaje.roomId,
          initials: mensaje.initials,
          avatar: mensaje.avatar,
          fotos: mensaje.fotos,
          codigo,
        });

        if (ganadores.length === 3) break;
      }

      return { palabra, ganadores };
    });
}

type ChatMessage = IdentidadChat & {
  initials: string;
  message: string;
  time: string;
  creadoEn: number;
};

type LiveMessage = {
  user: string;
  tiktokId?: string;
  comentarioId?: string;
  roomId?: string;
  avatar?: string;
  fotos?: string[];
  comment: string;
  time: string;
};

type EstadoConexion =
  | "conectando"
  | "conectado"
  | "desconectado"
  | "error"
  | "finalizado";

function extraerCodigo(texto: string): string | null {
  const match = texto.match(/(?<!\d)(\d{4})(?!\d)/);
  return match ? match[1] : null;
}

function useEsEscritorio() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(min-width: 1024px)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
}

const estadoHistorial: Record<EstadoPedido, string> = {
  Pendiente: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  Pagado: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Anulado: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
};

function ContadorPedidosCodigo({ cantidad }: { cantidad: number }) {
  const etiqueta = `${cantidad} pedido${cantidad === 1 ? "" : "s"} de hoy con este código en este live`;
  return (
    <span
      title={etiqueta}
      className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground tabular-nums"
    >
      <span aria-hidden="true">{cantidad}</span>
      <span className="sr-only">{etiqueta}</span>
    </span>
  );
}

function LiveChatPanel({
  username,
  active,
  sala,
  conteoCodigos,
  mensajesRegistrados,
  onUsarCodigo,
  onConectarOtro,
  onEspectadores,
  onSala,
  onFotoCliente,
}: {
  username: string;
  active: boolean;
  sala?: string;
  conteoCodigos?: ReadonlyMap<string, number>;
  mensajesRegistrados: Set<string>;
  onUsarCodigo: (codigo: string, mensaje: IdentidadChat) => void;
  onConectarOtro: () => void;
  onEspectadores: (usuario: string, sala: string, count: number) => void;
  onSala: (usuario: string, activa: boolean, roomId?: string) => void;
  onFotoCliente: (clienteId: string) => void;
}) {
  const [mensajes, setMensajes] = useState<ChatMessage[]>([]);
  const [estado, setEstado] = useState<EstadoConexion>("conectando");
  const estadoRef = useRef<EstadoConexion>("conectando");
  const [errorLive, setErrorLive] = useState<{
    message: string;
    usuarioNoExiste: boolean;
  } | null>(null);
  const [intento, setIntento] = useState(0);
  const [filtroChat, setFiltroChat] = useState<"todos" | "codigos">("todos");
  const [espectadores, setEspectadores] = useState<{
    count: number;
    label: string;
  } | null>(null);
  const [mensajeAnclado, setMensajeAnclado] = useState<{
    user: string;
    initials: string;
    avatar?: string;
    message: string;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const siguiendo = useRef(true);
  const autoScroll = useRef(false);
  const autoScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimoTop = useRef(0);
  const [mostrarIrAlFinal, setMostrarIrAlFinal] = useState(false);
  const [rondas, setRondas] = useState<RondaSorteo[]>([]);
  const rondasRef = useRef<RondaSorteo[]>([]);
  const timersRondas = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const cortesRef = useRef<Map<string, number>>(new Map());
  const mensajesRef = useRef<ChatMessage[]>([]);

  function pedidosDelCodigo(codigo: string, roomId?: string) {
    if (roomId && roomId !== sala) return 0;
    return conteoCodigos?.get(codigo) ?? 0;
  }

  const fijarAlFondo = useCallback((contenedor: HTMLDivElement) => {
    autoScroll.current = true;
    contenedor.scrollTop = contenedor.scrollHeight;
    ultimoTop.current = contenedor.scrollTop;

    if (autoScrollTimer.current) {
      clearTimeout(autoScrollTimer.current);
    }

    autoScrollTimer.current = setTimeout(() => {
      autoScroll.current = false;
    }, 150);
  }, []);

  const actualizarRondas = useCallback((siguientes: RondaSorteo[]) => {
    rondasRef.current = siguientes;
    setRondas(siguientes);
  }, []);

  const quitarRonda = useCallback(
    (id: string) => {
      const ronda = rondasRef.current.find((item) => item.id === id);

      if (ronda) {
        cortesRef.current.set(ronda.palabra, Date.now());
      }

      const timer = timersRondas.current.get(id);
      if (timer) {
        clearTimeout(timer);
        timersRondas.current.delete(id);
      }

      const restantes = rondasRef.current.filter((item) => item.id !== id);

      if (restantes.length > 0 && ronda?.abierta) {
        restantes[restantes.length - 1] = {
          ...restantes[restantes.length - 1],
          abierta: true,
        };
      }

      actualizarRondas(restantes);
    },
    [actualizarRondas],
  );

  const mostrarRonda = useCallback(
    (deteccion: DeteccionSorteo) => {
      const id = crypto.randomUUID();
      const nueva: RondaSorteo = {
        id,
        palabra: deteccion.palabra,
        ganadores: deteccion.ganadores.slice(0, 3),
        abierta: true,
      };

      actualizarRondas([
        ...rondasRef.current.map((ronda) => ({ ...ronda, abierta: false })),
        nueva,
      ]);

      const timer = setTimeout(() => {
        timersRondas.current.delete(id);
        quitarRonda(id);
      }, 120_000);

      timersRondas.current.set(id, timer);
    },
    [actualizarRondas, quitarRonda],
  );

  const alternarRonda = useCallback(
    (id: string) => {
      actualizarRondas(
        rondasRef.current.map((ronda) =>
          ronda.id === id
            ? { ...ronda, abierta: !ronda.abierta }
            : ronda,
        ),
      );
    },
    [actualizarRondas],
  );

  const cerrarAcordeon = useCallback(
    (id: string) => {
      actualizarRondas(
        rondasRef.current.map((ronda) =>
          ronda.id === id ? { ...ronda, abierta: false } : ronda,
        ),
      );
    },
    [actualizarRondas],
  );

  const procesarSorteo = useCallback(
    (mensajes: ChatMessage[]) => {
      const detecciones = detectarSorteos(mensajes, cortesRef.current);
      const ultima = rondasRef.current[rondasRef.current.length - 1];

      if (ultima) {
        const deteccionActual = detecciones.find(
          (deteccion) => deteccion.palabra === ultima.palabra,
        );

        if (deteccionActual) {
          const nuevos = deteccionActual.ganadores.filter(
            (ganador) =>
              !ultima.ganadores.some(
                (existente) =>
                  claveUsuarioChat(existente) === claveUsuarioChat(ganador),
              ),
          );

          if (nuevos.length > 0 && ultima.ganadores.length < 3) {
            const actualizada: RondaSorteo = {
              ...ultima,
              ganadores: [...ultima.ganadores, ...nuevos].slice(0, 3),
            };

            actualizarRondas([
              ...rondasRef.current.slice(0, -1),
              actualizada,
            ]);
          }
        }
      }

      const palabrasActivas = new Set(
        rondasRef.current.map((ronda) => ronda.palabra),
      );
      const nueva = detecciones.find(
        (deteccion) =>
          !palabrasActivas.has(deteccion.palabra) &&
          deteccion.ganadores.length > 0,
      );

      if (nueva) mostrarRonda(nueva);
    },
    [actualizarRondas, mostrarRonda],
  );

  const agregarMensaje = useCallback(
    (mensaje: ChatMessage) => {
      const siguiente = [...mensajesRef.current.slice(-49), mensaje];
      mensajesRef.current = siguiente;
      setMensajes(siguiente);
      procesarSorteo(siguiente);
    },
    [procesarSorteo],
  );

  useEffect(() => {
    const timers = timersRondas.current;

    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }

      timers.clear();

      if (autoScrollTimer.current) {
        clearTimeout(autoScrollTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    const source = abrirChatLive(username);

    source.addEventListener("chat", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as LiveMessage;
        const comment = (data.comment ?? "").trim();
        if (!comment) return;

        const user = (data.user ?? "Anónimo").trim() || "Anónimo";
        const nuevo: ChatMessage = {
          id: crypto.randomUUID(),
          user,
          tiktokId: data.tiktokId,
          comentarioId: data.comentarioId,
          roomId: data.roomId,
          initials: user.slice(0, 2).toUpperCase(),
          avatar: data.avatar?.trim() || undefined,
          fotos: data.fotos,
          message: comment,
          time: data.time ?? "",
          creadoEn: Date.now(),
        };
        agregarMensaje(nuevo);
      } catch {
        // Ignora eventos con formato inválido.
      }
    });

    source.addEventListener("foto-cliente", (event) => {
      try {
        const { clienteId } = JSON.parse((event as MessageEvent).data) as { clienteId?: string };
        if (clienteId) onFotoCliente(clienteId);
      } catch {
        // El historial sigue disponible aunque el aviso sea inválido.
      }
    });

    source.addEventListener("viewers", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          count?: number;
          label?: string;
          roomId?: string;
        };
        if (!data.roomId || typeof data.count !== "number" || !Number.isFinite(data.count) || data.count < 0) return;
        const count = data.count;
        onEspectadores(username, data.roomId, count);

        if (count > 0) {
          setEspectadores({ count, label: (data.label ?? "").trim() });
        } else {
          setEspectadores(null);
        }
      } catch {
        // Ignora eventos con formato inválido.
      }
    });

    source.addEventListener("pin", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          user?: string;
          avatar?: string;
          comment?: string;
        };
        const comment = (data.comment ?? "").trim();

        if (!comment) {
          setMensajeAnclado(null);
          return;
        }

        const user = (data.user ?? "Anónimo").trim() || "Anónimo";

        setMensajeAnclado({
          user,
          initials: user.slice(0, 2).toUpperCase(),
          avatar: data.avatar?.trim() || undefined,
          message: comment,
        });
      } catch {
        // Ignora eventos con formato inválido.
      }
    });

    source.addEventListener("pin-clear", () => {
      setMensajeAnclado(null);
    });

    source.addEventListener("status", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          status: string;
          roomId?: string;
        };
        if (data.status === "connected") {
          onSala(username, true, data.roomId);
          setEstado("conectado");
          setErrorLive(null);
        } else if (data.status === "ended") {
          onSala(username, false);
          setEstado("finalizado");
          setEspectadores(null);
          setMensajeAnclado(null);
          source.close();
        } else if (data.status === "disconnected") {
          onSala(username, false);
          setEstado((prev) =>
            prev === "finalizado" || prev === "error"
              ? prev
              : "desconectado",
          );
          setEspectadores(null);
          setMensajeAnclado(null);
        }
      } catch {
        // Ignora eventos con formato inválido.
      }
    });

    source.addEventListener("live-error", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          message?: string;
          code?: string;
        };
        const mensaje =
          data.message ?? "No se pudo conectar al live de TikTok.";
        setErrorLive({
          message: mensaje,
          usuarioNoExiste:
            data.code === "user-not-found" ||
            /no existe/i.test(mensaje) ||
            /does not exist/i.test(mensaje),
        });
      } catch {
        setErrorLive({
          message: "No se pudo conectar al live de TikTok.",
          usuarioNoExiste: false,
        });
      }
      setEstado("error");
      onSala(username, false);
      setEspectadores(null);
      setMensajeAnclado(null);
      source.close();
    });

    source.addEventListener("error", () => {
      onSala(username, false);
      setEspectadores(null);
      setMensajeAnclado(null);
      setEstado((prev) =>
        prev === "finalizado" || prev === "error"
          ? prev
          : "desconectado",
      );
    });

    return () => {
      source.close();
      onSala(username, false);
    };
  }, [username, intento, agregarMensaje, onEspectadores, onSala, onFotoCliente]);

  useEffect(() => {
    estadoRef.current = estado;
  }, [estado]);

  useEffect(() => {
    const alPerderConexion = () => {
      onSala(username, false);
      setEspectadores(null);
      setMensajeAnclado(null);
      setEstado((prev) =>
        prev === "finalizado" || prev === "error"
          ? prev
          : "desconectado",
      );
    };

    const alRecuperarConexion = () => {
      if (estadoRef.current === "desconectado") {
        setIntento((value) => value + 1);
      }
    };

    window.addEventListener("offline", alPerderConexion);
    window.addEventListener("online", alRecuperarConexion);

    return () => {
      window.removeEventListener("offline", alPerderConexion);
      window.removeEventListener("online", alRecuperarConexion);
    };
  }, [username, onSala]);

  useEffect(() => {
    if (!siguiendo.current) return;

    const contenedor = scrollRef.current;
    if (!contenedor) return;

    const frame = requestAnimationFrame(() => {
      if (!siguiendo.current) return;

      const actual = scrollRef.current;
      if (actual) fijarAlFondo(actual);
    });

    return () => cancelAnimationFrame(frame);
  }, [mensajes, fijarAlFondo]);

  useEffect(() => {
    const contenedor = scrollRef.current;
    if (!contenedor) return;

    fijarAlFondo(contenedor);
    siguiendo.current = true;
  }, [filtroChat, fijarAlFondo]);

  useEffect(() => {
    if (!active) return;

    const contenedor = scrollRef.current;
    if (contenedor && siguiendo.current) {
      fijarAlFondo(contenedor);
    }
  }, [active, fijarAlFondo]);

  const activo = estado === "conectado";
  const conectando = estado === "conectando";
  const desconectado = estado === "desconectado";
  const reconectando = conectando || desconectado;
  const fondoActivo = estado !== "conectado";
  const mensajesVisibles =
    filtroChat === "codigos"
      ? mensajes.filter((mensaje) => extraerCodigo(mensaje.message) !== null)
      : mensajes;
  const totalCodigos = mensajes.filter(
    (mensaje) => extraerCodigo(mensaje.message) !== null,
  ).length;
  const avatarAnclado = mensajeAnclado
    ? colorAvatar(mensajeAnclado.user)
    : null;

  function reconectar() {
    setMensajes([]);
    mensajesRef.current = [];
    setEspectadores(null);
    setMensajeAnclado(null);
    for (const timer of timersRondas.current.values()) {
      clearTimeout(timer);
    }
    timersRondas.current.clear();
    cortesRef.current.clear();
    actualizarRondas([]);
    setErrorLive(null);
    setEstado("conectando");
    setIntento((value) => value + 1);
    siguiendo.current = true;
    setMostrarIrAlFinal(false);
  }

  function cambiarFiltro(nuevo: "todos" | "codigos") {
    setFiltroChat(nuevo);
    siguiendo.current = true;
    setMostrarIrAlFinal(false);
  }

  function alDesplazar() {
    const contenedor = scrollRef.current;
    if (!contenedor) return;

    const top = contenedor.scrollTop;
    const distancia =
      contenedor.scrollHeight - top - contenedor.clientHeight;
    const alFondo = distancia < 80;
    const subiendo = top < ultimoTop.current - 2;

    ultimoTop.current = top;

    if (autoScroll.current) {
      autoScroll.current = false;
      if (autoScrollTimer.current) {
        clearTimeout(autoScrollTimer.current);
        autoScrollTimer.current = null;
      }
      return;
    }

    if (alFondo) {
      siguiendo.current = true;
      setMostrarIrAlFinal(false);
      return;
    }

    if (subiendo) {
      siguiendo.current = false;
      setMostrarIrAlFinal(true);
      return;
    }

    if (siguiendo.current) {
      fijarAlFondo(contenedor);
    }
  }

  function irAlFinal() {
    const contenedor = scrollRef.current;
    if (!contenedor) return;

    siguiendo.current = true;
    setMostrarIrAlFinal(false);
    fijarAlFondo(contenedor);
  }

  return (
    <div
      className={cn(
        "relative min-h-0 flex-1 flex-col",
        active ? "flex" : "hidden",
      )}
    >
      <div className="flex items-center gap-2 px-4 py-3">
        <span className="relative flex size-2">
          {reconectando && (
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-500 opacity-75" />
          )}
          <span
            className={cn(
              "relative inline-flex size-2 rounded-full",
              activo
                ? "bg-red-500"
                : reconectando
                  ? "bg-amber-500"
                  : "bg-rose-500",
            )}
          />
        </span>
        <p className="text-sm font-semibold">Chat del live</p>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {espectadores && (
            <span
              className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground tabular-nums"
              title={`${espectadores.count.toLocaleString("es-PE")} espectadores`}
            >
              <Eye size={12} />
              {espectadores.label ||
                espectadores.count.toLocaleString("es-PE")}
            </span>
          )}
          <Badge
            variant="outline"
            className={cn(
              "h-5 shrink-0 rounded-full border-0 px-2 text-[10px]",
              activo
                ? "bg-red-500/10 text-red-600 dark:text-red-400"
                : reconectando
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400",
            )}
          >
            {activo
              ? "EN VIVO"
              : conectando
                ? "CONECTANDO"
                : desconectado
                  ? "RECONECTANDO"
                  : estado === "finalizado"
                    ? "FINALIZADO"
                    : "SIN CONEXIÓN"}
          </Badge>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-4 py-2">
        <span className="text-[11px] text-muted-foreground">Mostrar</span>
        <div className="flex items-center rounded-lg bg-muted p-0.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => cambiarFiltro("todos")}
            className={cn(
              "h-6 rounded-md px-2 text-[11px]",
              filtroChat === "todos" &&
                "bg-background text-foreground shadow-sm hover:bg-background",
            )}
          >
            Todos
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => cambiarFiltro("codigos")}
            className={cn(
              "h-6 rounded-md px-2 text-[11px]",
              filtroChat === "codigos" &&
                "bg-background text-foreground shadow-sm hover:bg-background",
            )}
          >
            Solo códigos
            {totalCodigos > 0 ? ` (${totalCodigos})` : ""}
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={alDesplazar}
        onWheel={(event) => {
          autoScroll.current = false;

          const contenedor = event.currentTarget;
          if (
            event.deltaY < 0 &&
            siguiendo.current &&
            contenedor.scrollHeight > contenedor.clientHeight
          ) {
            siguiendo.current = false;
            setMostrarIrAlFinal(true);
          }
        }}
        onTouchStart={() => {
          autoScroll.current = false;
        }}
        className={cn(
          "flex-1 overflow-y-auto [overflow-anchor:none]",
          fondoActivo ? "p-0" : "p-3 sm:p-4",
        )}
      >
        {fondoActivo ? (
          <DrapeBackground
            className="h-full min-h-0 w-full flex-none bg-transparent p-0 dark:bg-transparent"
            pleat={26}
            opacity={0.35}
          >
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
              {estado === "error" ? (
                <>
                  <Danger
                    size={48}
                    weight="Filled"
                    className="text-rose-600 dark:text-rose-400"
                  />
                  <p className="text-sm font-medium">
                    No se pudo conectar al live
                  </p>
                  <p className="max-w-xs text-xs text-muted-foreground">
                    {errorLive?.message}
                  </p>
                  {errorLive?.usuarioNoExiste ? (
                    <Button size="sm" className="mt-2" onClick={onConectarOtro}>
                      Conectar otro
                    </Button>
                  ) : (
                    <Button size="sm" className="mt-2" onClick={reconectar}>
                      Reconectar
                    </Button>
                  )}
                </>
              ) : estado === "desconectado" ? (
                <>
                  <WifiOff
                    size={48}
                    weight="Filled"
                    className="text-amber-600 dark:text-amber-400"
                  />
                  <p className="text-sm font-medium">
                    El chat se ha desconectado
                  </p>
                  <p className="max-w-xs text-xs text-muted-foreground">
                    Espera mientras intentamos restaurar la conexión.
                  </p>
                  <Spinner className="mt-2 text-muted-foreground" />
                </>
              ) : estado === "finalizado" ? (
                <>
                  <CloudX
                    size={48}
                    weight="Filled"
                    className="text-rose-600 dark:text-rose-400"
                  />
                  <p className="text-sm font-medium">El live se acabó</p>
                  <p className="text-xs text-muted-foreground">
                    La transmisión terminó. Espera a la próxima.
                  </p>
                  <Button size="sm" className="mt-2" onClick={reconectar}>
                    Reconectar
                  </Button>
                </>
              ) : (
                <p className="text-sm font-medium text-foreground/80">
                  Conectando con @{username}…
                </p>
              )}
            </div>
          </DrapeBackground>
        ) : mensajes.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center">
            <p className="text-sm text-muted-foreground">
              Esperando comentarios del live…
            </p>
          </div>
        ) : mensajesVisibles.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center">
            <p className="text-sm text-muted-foreground">
              No hay comentarios con códigos todavía.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {mensajesVisibles.map((mensaje) => {
              const codigoChat = extraerCodigo(mensaje.message);
              const veces = codigoChat ? pedidosDelCodigo(codigoChat, mensaje.roomId) : 0;
              const registrado = mensajesRegistrados.has(mensaje.comentarioId ?? mensaje.id);
              const avatar = colorAvatar(mensaje.user);

              return (
                <div
                  key={mensaje.id}
                  className="flex gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-300 ease-out motion-reduce:animate-none"
                >
                  <div
                    className={cn(
                      "relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-[11px] font-semibold",
                      avatar.avatar,
                    )}
                  >
                    {mensaje.initials}
                    {mensaje.avatar && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={mensaje.avatar}
                          alt={mensaje.user}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 size-full object-cover"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      </>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <p
                        className={cn(
                          "truncate text-xs font-medium",
                          avatar.text,
                        )}
                      >
                        {mensaje.user}
                      </p>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {mensaje.time}
                      </span>
                    </div>

                    {codigoChat ? (
                      <div className="mt-1.5 space-y-1.5">
                        {mensaje.message.trim() !== codigoChat && (
                          <p className="text-sm text-foreground/80">
                            {mensaje.message}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          <p className="font-mono text-sm font-semibold tracking-widest text-emerald-700 dark:text-emerald-400">
                            {codigoChat}
                          </p>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() =>
                                onUsarCodigo(codigoChat, mensaje)
                              }
                            >
                              {registrado ? "Registrar otra vez" : "Registrar"}
                            </Button>
                            {veces > 0 && <ContadorPedidosCodigo cantidad={veces} />}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-sm text-foreground/80">
                        {mensaje.message}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {mostrarIrAlFinal && (
        <Button
          type="button"
          size="icon"
          onClick={irAlFinal}
          aria-label="Ir a los últimos mensajes"
          title="Ir a los últimos mensajes"
          className="absolute bottom-4 right-4 z-10 rounded-full shadow-lg animate-in fade-in slide-in-from-bottom-2"
        >
          <ArrowDown size={16} />
        </Button>
      )}

      {active && (rondas.length > 0 || mensajeAnclado) && (
        <div className="absolute left-1/2 top-20 z-20 flex max-h-[calc(100%-6rem)] w-[calc(100%-1rem)] max-w-[360px] -translate-x-1/2 flex-col gap-2 overflow-y-auto overscroll-contain">
          {rondas.map((sorteo) => (
            <Card
              key={sorteo.id}
              className="gap-0 overflow-hidden rounded-xl border border-border/60 bg-popover py-0 text-popover-foreground shadow-xl ring-0 animate-in fade-in slide-in-from-top-2 duration-200"
            >
              <div className="flex items-center gap-1 border-b px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => alternarRonda(sorteo.id)}
                  aria-expanded={sorteo.abierta}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left transition-colors hover:bg-muted/60"
                >
                  <p className="text-xs font-semibold">Ganadores</p>
                  <span className="truncate text-[11px] text-muted-foreground">
                    “{sorteo.palabra}”
                  </span>
                  <ChevronDown
                    size={14}
                    className={cn(
                      "ml-auto shrink-0 transition-transform duration-200",
                      sorteo.abierta && "rotate-180",
                    )}
                  />
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => quitarRonda(sorteo.id)}
                  aria-label="Cerrar sorteo"
                  title="Cerrar sorteo"
                  className="shrink-0"
                >
                  <X size={14} />
                </Button>
              </div>

              {sorteo.abierta && (
                <div className="grid grid-cols-3 gap-2 p-3 animate-in fade-in duration-150">
                  {[0, 1, 2].map((indice) => {
                    const ganador = sorteo.ganadores[indice];
                    const cantidadPedidos = ganador ? pedidosDelCodigo(ganador.codigo, ganador.roomId) : 0;
                    const avatar = ganador
                      ? colorAvatar(ganador.user)
                      : null;

                    return (
                      <div
                        key={indice}
                        className="flex min-w-0 flex-col items-center gap-1.5 rounded-lg bg-[#f6f8f7] px-1.5 py-2 text-center dark:bg-zinc-900"
                      >
                        <div className="relative mt-2">
                          <span
                            className={cn(
                              "absolute -top-2 left-1/2 z-10 flex size-5 -translate-x-1/2 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ring-2 ring-[#f6f8f7] dark:ring-zinc-900",
                              posicionesEstilos[indice + 1],
                            )}
                          >
                            {indice + 1}
                          </span>

                          {ganador ? (
                            <div
                              className={cn(
                                "relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-[11px] font-semibold",
                                avatar?.avatar,
                              )}
                            >
                              {ganador.initials}
                              {ganador.avatar && (
                                <>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={ganador.avatar}
                                    alt={ganador.user}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="absolute inset-0 size-full object-cover"
                                    onError={(event) => {
                                      event.currentTarget.style.display =
                                        "none";
                                    }}
                                  />
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-[11px] text-muted-foreground">
                              —
                            </div>
                          )}
                        </div>

                        {ganador ? (
                          <>
                            <div className="flex w-full min-w-0 items-center justify-center gap-1">
                              <p className={cn("min-w-0 truncate text-[11px] font-semibold", avatar?.text)}>
                                {ganador.user}
                              </p>
                              {cantidadPedidos > 0 && <ContadorPedidosCodigo cantidad={cantidadPedidos} />}
                            </div>
                            <p className="font-mono text-[10px] tracking-widest text-muted-foreground">
                              {ganador.codigo}
                            </p>
                            <Button
                              type="button"
                              size="xs"
                              onClick={() => {
                                onUsarCodigo(ganador.codigo, ganador);
                                cerrarAcordeon(sorteo.id);
                              }}
                              aria-label={`Registrar pedido de ${ganador.user}`}
                              title="Registrar pedido"
                              className="mt-0.5 h-auto min-h-6 w-full px-1 py-1 text-[10px] leading-tight whitespace-normal"
                            >
                              {mensajesRegistrados.has(ganador.comentarioId ?? ganador.id) ? "Registrar otra vez" : "Registrar"}
                            </Button>
                          </>
                        ) : (
                          <p className="text-[11px] text-muted-foreground">
                            Esperando…
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          ))}

          {mensajeAnclado && avatarAnclado && (
            <Card className="gap-0 overflow-hidden rounded-xl border border-border/60 bg-popover py-0 text-popover-foreground shadow-xl ring-0 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="flex items-center gap-2 border-b px-2 py-1.5">
                <Pin
                  size={14}
                  weight="Filled"
                  className="shrink-0 text-muted-foreground"
                />
                <p className="text-xs font-semibold">Mensaje destacado</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setMensajeAnclado(null)}
                  aria-label="Ocultar mensaje destacado"
                  title="Ocultar mensaje destacado"
                  className="ml-auto shrink-0"
                >
                  <X size={14} />
                </Button>
              </div>

              <div className="flex items-start gap-2.5 p-3">
                <div
                  className={cn(
                    "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-[11px] font-semibold",
                    avatarAnclado.avatar,
                  )}
                >
                  {mensajeAnclado.initials}
                  {mensajeAnclado.avatar && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={mensajeAnclado.avatar}
                        alt={mensajeAnclado.user}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 size-full object-cover"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    </>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "truncate text-xs font-semibold",
                      avatarAnclado.text,
                    )}
                  >
                    {mensajeAnclado.user}
                  </p>
                  <p className="mt-0.5 text-sm break-words whitespace-pre-wrap text-foreground/80">
                    {mensajeAnclado.message}
                  </p>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

export default function LivePage() {
  const [codigo, setCodigo] = useState("");
  const [buscarCodigo, setBuscarCodigo] = useState("");
  const [pedidoPorAnular, setPedidoPorAnular] = useState<Pedido | null>(null);
  const [lives, setLives] = useState<LiveTikTokGuardado[]>([]);
  const [liveActivo, setLiveActivo] = useState(0);
  const [livesMontados, setLivesMontados] = useState<number[]>([]);
  const [salas, setSalas] = useState<Record<string, { id?: string; activa: boolean }>>({});
  const [nuevoLive, setNuevoLive] = useState("");
  const [modoAgregarLive, setModoAgregarLive] = useState(false);
  const [cargandoLives, setCargandoLives] = useState(true);
  const [errorLives, setErrorLives] = useState<string | null>(null);
  const [guardandoLive, setGuardandoLive] = useState(false);
  const [livePorEliminar, setLivePorEliminar] =
    useState<LiveTikTokGuardado | null>(null);
  const [eliminandoLive, setEliminandoLive] = useState(false);
  const [registroAbierto, setRegistroAbierto] = useState(false);
  const [panelRegistroAbierto, setPanelRegistroAbierto] = useState(false);
  const [mensajesGuardados, setMensajesGuardados] = useState<string[]>([]);
  const [mensajePendiente, setMensajePendiente] = useState<(IdentidadChat & { codigo: string; live: string }) | null>(null);
  const esEscritorio = useEsEscritorio();

  const { pedidos, cargando, error, recargar, marcarFotoCliente } = usePedidos();
  const { dia, metricas, registrarEspectadores } = useMetricasLive();
  const pedidosHistorial = useMemo(() => pedidos
    .filter((pedido) => pedido.fechaISO === dia && pedido.codigo.includes(buscarCodigo))
    .sort((a, b) =>
      (b.creadoEn ?? "").localeCompare(a.creadoEn ?? "") ||
      b.id.length - a.id.length || b.id.localeCompare(a.id),
    )
    .slice(0, 15), [pedidos, dia, buscarCodigo]);
  const conteoPorSala = useMemo(() => contarPedidosHoyPorSala(pedidos, dia), [pedidos, dia]);
  const usuarioSeleccionado = modoAgregarLive ? undefined : lives[liveActivo]?.usuario;
  const salaSeleccionada = usuarioSeleccionado ? salas[usuarioSeleccionado] : undefined;
  const registrarSala = useCallback((usuario: string, activa: boolean, roomId?: string) => {
    setSalas((ultimas) => {
      const anterior = ultimas[usuario];
      const id = activa ? roomId : anterior?.id;
      if (anterior?.id === id && Boolean(anterior?.activa) === activa) return ultimas;
      return { ...ultimas, [usuario]: { id, activa } };
    });
  }, []);
  const mensajesRegistrados = new Set(mensajesGuardados);
  for (const pedido of pedidos) {
    if (pedido.comentarioId) mensajesRegistrados.add(pedido.comentarioId);
  }

  const consultarLives = useCallback(async () => {
    const response = await authFetch("/api/live/tiktok-usuarios", {
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as
      | { usuarios?: LiveTikTokApi[]; message?: string }
      | null;

    if (!response.ok) {
      throw new Error(
        data?.message ?? "No se pudieron cargar los lives guardados.",
      );
    }

    return (data?.usuarios ?? []).map((item) => ({
      id: Number(item.id),
      usuario: String(item.usuario),
    }));
  }, []);

  const cargarLives = useCallback(async () => {
    setCargandoLives(true);
    setErrorLives(null);

    try {
      const guardados = await consultarLives();
      setLives(guardados);
      setLiveActivo(0);
      setLivesMontados(guardados[0] ? [guardados[0].id] : []);
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los lives guardados.";
      setErrorLives(mensaje);
      toast.error("No se pudieron cargar los lives guardados", {
        description: mensaje,
      });
    } finally {
      setCargandoLives(false);
    }
  }, [consultarLives]);

  useEffect(() => {
    let activo = true;

    consultarLives().then(
      (guardados) => {
        if (!activo) return;
        setLives(guardados);
        setLiveActivo(0);
        setLivesMontados(guardados[0] ? [guardados[0].id] : []);
        setCargandoLives(false);
      },
      (err: unknown) => {
        if (!activo) return;
        const mensaje =
          err instanceof Error
            ? err.message
            : "No se pudieron cargar los lives guardados.";
        setErrorLives(mensaje);
        setCargandoLives(false);
        toast.error("No se pudieron cargar los lives guardados", {
          description: mensaje,
        });
      },
    );

    return () => {
      activo = false;
    };
  }, [consultarLives]);

  const conteoCodigos: Record<string, number> = {};
  for (const pedido of pedidos) {
    conteoCodigos[pedido.codigo] = (conteoCodigos[pedido.codigo] ?? 0) + 1;
  }

  function marcarUsoLive(id: number) {
    void authFetch(`/api/live/tiktok-usuarios/${id}/uso`, {
      method: "PATCH",
    }).catch(() => {});
  }

  function seleccionarLive(index: number) {
    const live = lives[index];
    setLiveActivo(index);
    setModoAgregarLive(false);
    setNuevoLive("");

    if (!live) return;

    setLivesMontados((prev) =>
      prev.includes(live.id) ? prev : [...prev, live.id],
    );
    marcarUsoLive(live.id);
  }

  async function agregarLive() {
    const limpio = normalizarUsuarioLive(nuevoLive);
    if (!limpio || guardandoLive) return;

    const existente = lives.findIndex((live) => live.usuario === limpio);

    if (existente >= 0) {
      seleccionarLive(existente);
      setNuevoLive("");
      setModoAgregarLive(false);
      return;
    }

    if (lives.length >= MAX_LIVES_GUARDADOS) {
      toast.error("Máximo 4 lives", {
        description: "Elimina un live guardado para poder agregar otro.",
      });
      return;
    }

    if (!usuarioLiveValido(limpio)) {
      toast.error("Usuario de TikTok inválido", {
        description:
          "Usa de 2 a 24 caracteres: letras, números, puntos o guion bajo.",
      });
      return;
    }

    setGuardandoLive(true);

    try {
      const response = await authFetch("/api/live/tiktok-usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario: limpio }),
      });
      const data = (await response.json().catch(() => null)) as
        | { usuario?: LiveTikTokApi; message?: string }
        | null;

      if (!response.ok || !data?.usuario) {
        throw new Error(
          data?.message ?? "No se pudo guardar el usuario de TikTok.",
        );
      }

      const nuevo: LiveTikTokGuardado = {
        id: Number(data.usuario.id),
        usuario: data.usuario.usuario,
      };
      const indice = lives.length;

      setLives((prev) => [
        ...prev.filter((live) => live.id !== nuevo.id),
        nuevo,
      ]);
      setLiveActivo(indice);
      setLivesMontados((prev) =>
        prev.includes(nuevo.id) ? prev : [...prev, nuevo.id],
      );
      setNuevoLive("");
      setModoAgregarLive(false);
      setErrorLives(null);

      toast.success("Live agregado", {
        description: `@${nuevo.usuario} se guardó y se conectará automáticamente.`,
      });
    } catch (err) {
      toast.error("No se pudo agregar el live", {
        description:
          err instanceof Error ? err.message : "Intenta nuevamente.",
      });
    } finally {
      setGuardandoLive(false);
    }
  }

  async function confirmarEliminarLive() {
    const objetivo = livePorEliminar;
    if (!objetivo || eliminandoLive) return;

    setEliminandoLive(true);

    try {
      const response = await authFetch(
        `/api/live/tiktok-usuarios/${objetivo.id}`,
        { method: "DELETE" },
      );
      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!response.ok && response.status !== 404) {
        throw new Error(data?.message ?? "No se pudo eliminar el live.");
      }

      const indiceEliminado = lives.findIndex(
        (live) => live.id === objetivo.id,
      );
      const restantes = lives.filter((live) => live.id !== objetivo.id);
      let siguienteActivo = liveActivo;

      if (indiceEliminado >= 0) {
        if (restantes.length === 0) {
          siguienteActivo = 0;
        } else if (indiceEliminado < liveActivo) {
          siguienteActivo = liveActivo - 1;
        } else if (indiceEliminado === liveActivo) {
          siguienteActivo = Math.min(liveActivo, restantes.length - 1);
        }
      }

      const siguienteLive = restantes[siguienteActivo];

      setLives(restantes);
      setLiveActivo(siguienteActivo);
      setLivesMontados((prev) => {
        const limpio = prev.filter((id) => id !== objetivo.id);
        if (siguienteLive && !limpio.includes(siguienteLive.id)) {
          limpio.push(siguienteLive.id);
        }
        return limpio;
      });

      if (siguienteLive) marcarUsoLive(siguienteLive.id);

      setLivePorEliminar(null);

      toast.success("Live eliminado", {
        description: `@${objetivo.usuario} ya no se conectará automáticamente.`,
      });
    } catch (err) {
      toast.error("No se pudo eliminar el live", {
        description:
          err instanceof Error ? err.message : "Intenta nuevamente.",
      });
    } finally {
      setEliminandoLive(false);
    }
  }

  const { formulario: tarjetaRegistro, ajustes, guardandoPedido, limpiarCliente } = useFormularioPedido({
    codigo,
    onCodigoChange: (valor) => {
      setCodigo(valor);
      if (mensajePendiente && valor !== mensajePendiente.codigo) setMensajePendiente(null);
    },
    origen: {
      live: mensajePendiente?.live ?? usuarioSeleccionado,
      liveSalaId: mensajePendiente
        ? mensajePendiente.roomId
        : (salaSeleccionada?.activa ? salaSeleccionada.id : undefined),
      cliente: mensajePendiente?.user === "Anónimo" ? undefined : mensajePendiente?.user,
      tiktokId: mensajePendiente?.tiktokId,
      comentarioId: mensajePendiente?.comentarioId,
      fotoUrl: mensajePendiente?.avatar,
      fotoUrls: mensajePendiente?.fotos,
    },
    clienteComentario: mensajePendiente ? {
      nombre: mensajePendiente.user,
      foto: mensajePendiente.avatar,
    } : undefined,
    reservasCodigo: conteoCodigos[codigo],
    onRegistrado: () => {
      if (mensajePendiente) {
        setMensajesGuardados((prev) => [...prev, mensajePendiente.comentarioId ?? mensajePendiente.id]);
      }
      setRegistroAbierto(false);
      setPanelRegistroAbierto(false);
    },
    mostrarCabecera: !esEscritorio,
  });

  function usarCodigo(codigoChat: string, mensaje: IdentidadChat, live: string) {
    if (guardandoPedido) return;
    setCodigo(codigoChat);
    limpiarCliente();
    setMensajePendiente({ ...mensaje, codigo: codigoChat, live });
    if (window.matchMedia("(max-width: 1023px)").matches) {
      setRegistroAbierto(true);
    } else {
      setPanelRegistroAbierto(true);
    }
  }

  const formularioLive = (
    <DotField
      className="min-h-0 flex-1 bg-transparent px-6 text-center dark:bg-transparent"
      spacing={16}
      interactive
      opacity={0.25}
    >
      <div className="relative z-10 flex flex-col items-center gap-3">
        <span className="relative mb-1 flex size-12 shrink-0 overflow-hidden rounded-full shadow-sm ring-1 ring-black/10 dark:ring-white/15">
          <Image
            src="/img/live/tiktok-logo.jpg"
            alt="Logo de TikTok"
            width={740}
            height={740}
            loading="eager"
            className="size-full scale-[1.08] object-cover"
          />
        </span>
        <p className="text-sm font-semibold">¿Qué live quieres ver?</p>
        <p className="max-w-[220px] text-xs text-muted-foreground">
          Escribe el usuario de TikTok para conectar el chat.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void agregarLive();
          }}
          className="flex w-full max-w-[260px] items-center gap-2"
        >
          <Input
            value={nuevoLive}
            onChange={(event) => setNuevoLive(event.target.value)}
            placeholder="usuario de TikTok"
            aria-label="Usuario de TikTok"
            maxLength={25}
            className="h-9"
          />
          <Button
            type="submit"
            size="sm"
            className="shrink-0"
            disabled={!nuevoLive.trim() || guardandoLive}
          >
            {guardandoLive ? "Guardando…" : "Ver live"}
          </Button>
        </form>
      </div>
    </DotField>
  );

  return (
    <div className="grid w-full grid-cols-1 gap-4 p-0 max-lg:fixed max-lg:inset-x-0 max-lg:top-14 max-lg:bottom-0 max-lg:z-10 max-lg:block max-lg:min-h-0 max-lg:gap-0 max-lg:pb-[env(safe-area-inset-bottom)] lg:grid-cols-[270px_minmax(0,1fr)_320px] lg:p-6 xl:grid-cols-[360px_minmax(0,1fr)_400px] 2xl:grid-cols-[420px_minmax(0,1fr)_500px]">
      {esEscritorio ? (
        <div className="relative hidden min-w-0 lg:sticky lg:top-20 lg:block lg:h-[calc(100svh-6.5rem)]">
          <div className="relative h-full overflow-hidden rounded-xl">
            <LiveMetricsPanel
              className="h-full"
              usuarioActivo={usuarioSeleccionado}
              salaActiva={salaSeleccionada?.id}
              transmisionActiva={salaSeleccionada?.activa ?? false}
              metricas={metricas}
              onAbrirRegistro={() => setPanelRegistroAbierto(true)}
            />

            <div
              id="panel-registrar-pedido-live"
              aria-hidden={!panelRegistroAbierto}
              inert={!panelRegistroAbierto}
              className={cn(
                "absolute inset-0 z-20 flex flex-col bg-[#f6f8f7] ring-0 transition-[translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10",
                panelRegistroAbierto
                  ? "pointer-events-auto translate-x-0"
                  : "pointer-events-none -translate-x-full",
              )}
            >
              <div className="flex shrink-0 items-center gap-2 px-4 py-3">
                <p className="text-sm font-semibold">Registrar pedido</p>
                <div className="ml-auto flex items-center gap-0.5">
                  {ajustes}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setPanelRegistroAbierto(false)}
                    disabled={guardandoPedido}
                    aria-label="Cerrar registrar pedido"
                    title="Cerrar"
                    className="size-7 text-muted-foreground"
                  >
                    <X size={16} />
                  </Button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
                {tarjetaRegistro}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <Card
        className={cn(
          "flex h-full min-h-0 flex-col gap-0 overflow-hidden rounded-xl bg-transparent py-0 ring-0 max-lg:rounded-none dark:bg-transparent lg:sticky lg:top-20 lg:h-[calc(100svh-6.5rem)]",
        )}
      >
        {cargandoLives ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <Spinner className="size-6 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              Cargando lives guardados…
            </p>
          </div>
        ) : errorLives && lives.length === 0 ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle size={18} />
            </span>
            <p className="text-sm font-semibold">
              No se pudieron cargar los lives
            </p>
            <p className="max-w-[240px] text-xs text-muted-foreground">
              {errorLives}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void cargarLives()}
            >
              <Refresh size={14} />
              Reintentar
            </Button>
          </div>
        ) : lives.length === 0 ? (
          formularioLive
        ) : (
          <>
            <div className="flex items-center gap-1 px-2 py-1.5">
              <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
                {lives.map((live, index) => (
                  <div
                    key={live.id}
                    className={cn(
                      "flex shrink-0 items-center rounded-md transition-colors",
                      index === liveActivo && !modoAgregarLive
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted/60",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => seleccionarLive(index)}
                      title={`@${live.usuario}`}
                      className="h-7 max-w-[100px] rounded-l-md pr-1 pl-2 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="block truncate">@{live.usuario}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLivePorEliminar(live)}
                      aria-label={`Eliminar @${live.usuario}`}
                      title={`Eliminar @${live.usuario}`}
                      className="flex h-7 w-6 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="ml-auto flex shrink-0 items-center gap-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Agregar live"
                  title={
                    lives.length >= MAX_LIVES_GUARDADOS
                      ? "Máximo 4 lives"
                      : "Agregar live"
                  }
                  aria-pressed={modoAgregarLive}
                  disabled={lives.length >= MAX_LIVES_GUARDADOS}
                  onClick={() => {
                    setNuevoLive("");
                    setModoAgregarLive(true);
                  }}
                  className={cn(
                    "shrink-0 max-lg:size-8",
                    modoAgregarLive &&
                      "bg-muted text-foreground hover:bg-muted",
                  )}
                >
                  <Plus size={14} className="size-4 lg:size-3" />
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Registrar pedido"
                  title="Registrar pedido"
                  onClick={() => setRegistroAbierto(true)}
                  className="max-lg:size-8 lg:hidden"
                >
                  <Receipt5 size={14} className="size-4" />
                </Button>
              </div>
            </div>

            {modoAgregarLive ? (
              formularioLive
            ) : (
              lives
                .filter((live) => livesMontados.includes(live.id))
                .map((live) => (
                  <LiveChatPanel
                    key={live.id}
                    username={live.usuario}
                    active={lives[liveActivo]?.id === live.id}
                    sala={salas[live.usuario]?.id}
                    conteoCodigos={conteoPorSala.get(claveSalaLive(live.usuario, salas[live.usuario]?.id) ?? "")}
                    mensajesRegistrados={mensajesRegistrados}
                    onUsarCodigo={(codigo, mensaje) => usarCodigo(codigo, mensaje, live.usuario)}
                    onEspectadores={registrarEspectadores}
                    onSala={registrarSala}
                    onFotoCliente={marcarFotoCliente}
                    onConectarOtro={() => {
                      setNuevoLive("");
                      setModoAgregarLive(true);
                    }}
                  />
                ))
            )}
          </>
        )}
      </Card>

      <Card
        className={cn(
          "hidden h-[560px] flex-col gap-0 overflow-hidden rounded-none bg-transparent py-0 ring-0 lg:sticky lg:top-20 lg:flex lg:h-[calc(100svh-6.5rem)] dark:bg-transparent dark:ring-0",
        )}
      >
        <div className="flex items-center gap-2 px-4 py-3">
          <p className="text-sm font-semibold">Historial de pedidos</p>
          <Badge
            variant="outline"
            className="ml-auto h-5 rounded-full border-0 bg-muted px-2 text-[10px] text-muted-foreground"
          >
            {pedidosHistorial.length}
          </Badge>
        </div>
        <div className="relative mx-3 mb-2">
          <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" inputMode="numeric" maxLength={4}
            placeholder="Buscar código" aria-label="Buscar código en el historial"
            value={buscarCodigo} onChange={(evento) => setBuscarCodigo(evento.target.value.replace(/\D/g, ""))}
            className="h-8 pl-8 text-xs" />
        </div>

        <div className="flex-1 overflow-y-auto">
          {error && <Button variant="ghost" onClick={() => void recargar()}>{error} Reintentar</Button>}
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-background">
              <TableRow>
                <TableHead className="h-9 pl-3 text-[10px] uppercase tracking-wide">
                  Código
                </TableHead>
                <TableHead className="h-9 text-[10px] uppercase tracking-wide">
                  Conjunto
                </TableHead>
                <TableHead className="h-9 text-right text-[10px] uppercase tracking-wide">
                  Total
                </TableHead>
                <TableHead className="h-9 pr-3 text-[10px] uppercase tracking-wide">
                  Estado
                </TableHead>
                <TableHead className="h-9 w-8 pr-2">
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cargando && (
                <TableRow><TableCell colSpan={5}><Skeleton className="my-2 h-8" /></TableCell></TableRow>
              )}
              {!cargando && !error && pedidosHistorial.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="p-4 text-center text-sm text-muted-foreground">
                    {buscarCodigo ? "No hay pedidos de hoy con ese código." : "Aún no hay pedidos registrados hoy."}
                  </TableCell>
                </TableRow>
              )}
              {pedidosHistorial.map((pedido) => (
                <TableRow key={pedido.id}>
                  <TableCell className="pl-3 align-middle whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <p className="font-mono text-xs font-medium tracking-widest">
                        {pedido.codigo}
                      </p>
                      {(pedido.cliente || pedido.clienteId) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              tabIndex={0}
                              aria-label={pedido.cliente ?? "Cliente de TikTok"}
                              className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <FotoCliente
                                id={pedido.clienteId}
                                nombre={pedido.cliente ?? "Cliente de TikTok"}
                                disponible={pedido.clienteTieneFoto}
                                size={24}
                                className="bg-muted text-[9px] text-foreground dark:bg-muted"
                              />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>{pedido.cliente ?? "Cliente de TikTok"}</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="max-w-[125px] truncate text-xs font-medium">
                      {pedido.conjunto}
                    </p>
                    <p className="max-w-[140px] truncate text-[10px] text-muted-foreground">
                      {[pedido.tipo, pedido.color, pedido.talla]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </TableCell>
                  <TableCell className="text-right text-xs tabular-nums">
                    {pedido.regalo ? (
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Regalo
                      </span>
                    ) : (
                      money.format(pedido.total)
                    )}
                  </TableCell>
                  <TableCell className="pr-3">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap",
                        estadoHistorial[pedido.estado],
                      )}
                    >
                      {pedido.estado}
                    </span>
                  </TableCell>
                  <TableCell className="pr-2 text-right">
                    {sePuedeAnularPedido(pedido) && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Anular pedido ${pedido.codigo}`}
                            className="text-destructive hover:text-destructive"
                            onClick={() => setPedidoPorAnular(pedido)}
                          >
                            <Trash size={14} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Anular pedido</TooltipContent>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <AnularPedidosDialog pedidos={pedidoPorAnular ? [pedidoPorAnular] : []} onCerrar={() => setPedidoPorAnular(null)} />

      <Sheet
        open={!esEscritorio && registroAbierto}
        onOpenChange={(abierto) => { if (!guardandoPedido) setRegistroAbierto(abierto); }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="max-h-[90svh] gap-0 overflow-y-auto overscroll-contain rounded-t-2xl border-t p-0 pb-[env(safe-area-inset-bottom)] [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Registrar pedido</SheetTitle>
            <SheetDescription>Completa los datos del pedido.</SheetDescription>
          </SheetHeader>
          <div
            aria-hidden="true"
            className="mx-auto mt-2 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/30"
          />
          <div className="shrink-0">{tarjetaRegistro}</div>
        </SheetContent>
      </Sheet>

      <Dialog
        open={livePorEliminar !== null}
        onOpenChange={(open) => {
          if (!open && !eliminandoLive) setLivePorEliminar(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Eliminar live</DialogTitle>
            <DialogDescription>
              Se quitará @{livePorEliminar?.usuario} de los lives guardados y
              se cerrará su conexión al chat.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={eliminandoLive}
              onClick={() => setLivePorEliminar(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={eliminandoLive}
              onClick={() => void confirmarEliminarLive()}
            >
              {eliminandoLive ? "Eliminando…" : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
