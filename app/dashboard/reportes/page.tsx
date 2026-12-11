"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getPedidos,
  getPedidosServidor,
  subscribePedidos,
} from "@/lib/pedidos-store";
import { cn } from "@/lib/utils";
import {
  CartShopping,
  DollarCircle,
  Gift,
  MoneyRecive,
  Receipt5,
  Tag,
  Users,
} from "reicon-react";

const money = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  maximumFractionDigits: 0,
});

const panel =
  "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";

function ultimosDias(fechas: string[], cantidad = 7) {
  const ordenadas = [...new Set(fechas)].sort();
  const ultima = ordenadas[ordenadas.length - 1];

  if (!ultima) return [];

  const [year, month, day] = ultima.split("-").map(Number);

  return Array.from({ length: cantidad }, (_, index) => {
    const fecha = new Date(year, month - 1, day - (cantidad - 1 - index), 12);
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");

    return `${fecha.getFullYear()}-${mes}-${dia}`;
  });
}

function fechaCorta(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const fecha = new Date(year, month - 1, day, 12);

  return fecha.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
  });
}

function Sparkline({
  data,
  className,
}: {
  data: number[];
  className?: string;
}) {
  const width = 88;
  const height = 32;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data
    .map((value, index) => {
      const x = (index / Math.max(data.length - 1, 1)) * width;
      const y = height - 3 - ((value - min) / range) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("h-8 w-24 shrink-0", className)}
      fill="none"
      aria-hidden="true"
    >
      <polyline
        points={points}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type Segmento = {
  label: string;
  value: number;
  color: string;
};

function Donut({ data, total }: { data: Segmento[]; total: number }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const gap = 8;

  const segments = data.map((segmento, index) => {
    const length = total > 0 ? (segmento.value / total) * circumference : 0;
    const offset =
      total > 0
        ? data
            .slice(0, index)
            .reduce(
              (sum, item) => sum + (item.value / total) * circumference,
              0,
            )
        : 0;

    return {
      ...segmento,
      dash: Math.max(length - gap, 0),
      offset,
    };
  });

  return (
    <svg viewBox="0 0 100 100" className="size-44 -rotate-90" aria-hidden="true">
      <circle
        cx="50"
        cy="50"
        r={radius}
        fill="none"
        strokeWidth={10}
        className="stroke-muted"
      />
      {segments.map((segmento) => (
        <circle
          key={segmento.label}
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={segmento.color}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={`${segmento.dash} ${circumference - segmento.dash}`}
          strokeDashoffset={-segmento.offset}
        />
      ))}
    </svg>
  );
}

function AreaChart({ data }: { data: number[] }) {
  const width = 320;
  const height = 150;
  const pad = 10;
  const puntos = data.length > 1 ? data : [data[0] ?? 0, data[0] ?? 0];
  const min = Math.min(...puntos);
  const max = Math.max(...puntos);
  const range = max - min || 1;

  const x = (index: number) =>
    pad + (index / (puntos.length - 1)) * (width - pad * 2);
  const y = (value: number) =>
    height - pad - ((value - min) / range) * (height - pad * 2);

  const line = puntos
    .map(
      (value, index) =>
        `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(value).toFixed(1)}`,
    )
    .join(" ");
  const area = `${line} L${x(puntos.length - 1).toFixed(1)},${height} L${x(0).toFixed(1)},${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-44 w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="reportesAreaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#reportesAreaFill)" />
      <path
        d={line}
        fill="none"
        stroke="#2dd4bf"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function AvatarCliente({
  nombre,
  avatar,
  className,
}: {
  nombre: string;
  avatar?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[10px] font-semibold",
        className,
      )}
    >
      {nombre.slice(0, 2).toUpperCase()}
      {avatar && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={avatar}
            alt={nombre}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 size-full object-cover"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        </>
      )}
    </span>
  );
}

type Kpi = {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  spark: number[];
  iconClass: string;
  badgeClass: string;
  accent: string;
  cardClass?: string;
  muted?: boolean;
};

export default function ReportesPage() {
  const pedidos = useSyncExternalStore(
    subscribePedidos,
    getPedidos,
    getPedidosServidor,
  );

  const validos = pedidos.filter((pedido) => pedido.estado !== "Anulado");
  const pendientes = pedidos.filter(
    (pedido) => pedido.estado === "Pendiente",
  );
  const ingresos = validos.reduce((sum, pedido) => sum + pedido.total, 0);
  const porCobrar = pendientes.reduce(
    (sum, pedido) => sum + pedido.total,
    0,
  );
  const ticket = validos.length > 0 ? ingresos / validos.length : 0;

  const usuarios = new Map<
    string,
    { nombre: string; avatar?: string; pedidos: number; total: number }
  >();

  for (const pedido of validos) {
    const nombre = pedido.cliente?.trim();
    if (!nombre) continue;

    const key = nombre.toLowerCase();
    const actual = usuarios.get(key);

    if (actual) {
      actual.pedidos += 1;
      actual.total += pedido.total;
      actual.avatar = actual.avatar || pedido.clienteAvatar;
    } else {
      usuarios.set(key, {
        nombre,
        avatar: pedido.clienteAvatar,
        pedidos: 1,
        total: pedido.total,
      });
    }
  }

  const topUsuarios = [...usuarios.values()]
    .sort((a, b) => b.pedidos - a.pedidos || b.total - a.total)
    .slice(0, 5);

  const codigos = new Map<
    string,
    { codigo: string; conjunto: string; pedidos: number; total: number }
  >();

  for (const pedido of validos) {
    const actual = codigos.get(pedido.codigo);

    if (actual) {
      actual.pedidos += 1;
      actual.total += pedido.total;
    } else {
      codigos.set(pedido.codigo, {
        codigo: pedido.codigo,
        conjunto: pedido.conjunto,
        pedidos: 1,
        total: pedido.total,
      });
    }
  }

  const topCodigos = [...codigos.values()]
    .sort((a, b) => b.pedidos - a.pedidos || b.total - a.total)
    .slice(0, 6);

  const vivos = new Map<string, { live: string; pedidos: number; total: number }>();

  for (const pedido of validos) {
    if (!pedido.live) continue;

    const actual = vivos.get(pedido.live);

    if (actual) {
      actual.pedidos += 1;
      actual.total += pedido.total;
    } else {
      vivos.set(pedido.live, {
        live: pedido.live,
        pedidos: 1,
        total: pedido.total,
      });
    }
  }

  const topVivos = [...vivos.values()]
    .sort((a, b) => b.pedidos - a.pedidos || b.total - a.total)
    .slice(0, 5);

  const conjuntos = new Map<
    string,
    { conjunto: string; pedidos: number; total: number }
  >();

  for (const pedido of validos) {
    const actual = conjuntos.get(pedido.conjunto);

    if (actual) {
      actual.pedidos += 1;
      actual.total += pedido.total;
    } else {
      conjuntos.set(pedido.conjunto, {
        conjunto: pedido.conjunto,
        pedidos: 1,
        total: pedido.total,
      });
    }
  }

  const topConjuntos = [...conjuntos.values()]
    .sort((a, b) => b.pedidos - a.pedidos || b.total - a.total)
    .slice(0, 5);

  const estados: Segmento[] = [
    {
      label: "Pendiente",
      value: pedidos.filter((pedido) => pedido.estado === "Pendiente").length,
      color: "#f59e0b",
    },
    {
      label: "Pagado",
      value: pedidos.filter((pedido) => pedido.estado === "Pagado").length,
      color: "#10b981",
    },
    {
      label: "Anulado",
      value: pedidos.filter((pedido) => pedido.estado === "Anulado").length,
      color: "#f43f5e",
    },
  ].filter((estado) => estado.value > 0);

  const dias = new Map<string, number>();

  for (const pedido of validos) {
    dias.set(pedido.fechaISO, (dias.get(pedido.fechaISO) ?? 0) + pedido.total);
  }

  const fechas = ultimosDias([...dias.keys()]);
  const serieDias = fechas.map((fecha) => ({
    fecha,
    total: dias.get(fecha) ?? 0,
    label: fechaCorta(fecha),
  }));
  const valoresDia = serieDias.map((dia) => dia.total);
  const sparkData =
    valoresDia.length > 1
      ? valoresDia
      : [valoresDia[0] ?? 0, valoresDia[0] ?? 0];

  const maxUsuario = topUsuarios[0]?.pedidos ?? 1;
  const maxVivo = topVivos[0]?.pedidos ?? 1;
  const maxConjunto = topConjuntos[0]?.pedidos ?? 1;
  const totalEstados = pedidos.length;

  const kpis: Kpi[] = [
    {
      label: "Ingresos",
      value: money.format(ingresos),
      detail: `${validos.length} pedidos válidos`,
      icon: <DollarCircle size={18} />,
      spark: sparkData,
      iconClass: "bg-white/15 text-white",
      badgeClass: "bg-white/20 text-white",
      accent: "text-white/80",
      cardClass: "border-0 bg-blue-950 text-white ring-0 dark:bg-blue-950",
    },
    {
      label: "Pedidos",
      value: pedidos.length.toString(),
      detail: `${pendientes.length} pendientes`,
      icon: <CartShopping size={18} />,
      spark: sparkData,
      iconClass: "bg-white/10 text-teal-300",
      badgeClass: "bg-emerald-400/15 text-emerald-300",
      accent: "text-teal-300",
      cardClass:
        "bg-zinc-700 text-white ring-0 dark:bg-zinc-700 dark:ring-white/10",
      muted: true,
    },
    {
      label: "Ticket promedio",
      value: money.format(ticket),
      detail: "Por pedido válido",
      icon: <Receipt5 size={18} />,
      spark: sparkData,
      iconClass: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
      badgeClass: "bg-muted text-muted-foreground",
      accent: "text-violet-500",
    },
    {
      label: "Por cobrar",
      value: money.format(porCobrar),
      detail: `${pendientes.length} pendientes`,
      icon: <MoneyRecive size={18} />,
      spark: sparkData,
      iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      accent: "text-amber-500",
    },
  ];

  const resumen = [
    {
      label: "Usuarios TikTok",
      value: usuarios.size.toString(),
      icon: <Users size={17} />,
      iconClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    },
    {
      label: "Códigos únicos",
      value: codigos.size.toString(),
      icon: <Tag size={17} />,
      iconClass: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    },
    {
      label: "Pedidos de regalo",
      value: pedidos.filter((pedido) => pedido.regalo).length.toString(),
      icon: <Gift size={17} />,
      iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
  ];

  function porcentaje(valor: number) {
    return totalEstados > 0
      ? Math.round((valor / totalEstados) * 100)
      : 0;
  }

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className={cn(panel, kpi.cardClass)}>
            <CardHeader>
              <div
                className={cn(
                  "flex size-9 items-center justify-center rounded-lg",
                  kpi.iconClass,
                )}
              >
                {kpi.icon}
              </div>
              <CardAction>
                <Badge
                  variant="outline"
                  className={cn(
                    "h-6 rounded-full border-0 px-2 text-[11px]",
                    kpi.badgeClass,
                  )}
                >
                  {kpi.detail}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p
                  className={cn(
                    "text-xs",
                    kpi.muted || kpi.cardClass
                      ? "text-white/70"
                      : "text-muted-foreground",
                  )}
                >
                  {kpi.label}
                </p>
                <p className="mt-1.5 truncate text-2xl font-semibold tracking-tight">
                  {kpi.value}
                </p>
              </div>
              <Sparkline data={kpi.spark} className={kpi.accent} />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {resumen.map((item) => (
          <Card key={item.label} className={cn(panel, "gap-0 py-0")}>
            <CardContent className="flex items-center gap-3 p-4">
              <span
                className={cn(
                  "flex size-9 items-center justify-center rounded-lg",
                  item.iconClass,
                )}
              >
                {item.icon}
              </span>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {item.label}
                </p>
                <p className="text-lg font-semibold tracking-tight">
                  {item.value}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className={cn(panel, "flex flex-col lg:col-span-3")}>
          <CardHeader className="border-b pb-3">
            <CardTitle>Ventas por día</CardTitle>
            <CardDescription>
              Pedidos válidos, sin anulados
            </CardDescription>
            <CardAction>
              <Badge
                variant="outline"
                className="h-6 rounded-full border-0 bg-emerald-500/10 px-2 text-[11px] text-emerald-600 dark:text-emerald-400"
              >
                {serieDias.length} días
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-center pt-4">
            {serieDias.length === 0 ? (
              <div className="flex h-48 items-center justify-center">
                <p className="text-xs text-muted-foreground">
                  Aún no hay ventas registradas.
                </p>
              </div>
            ) : (
              <>
                <AreaChart data={valoresDia} />
                <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                  <span>{serieDias[0]?.label}</span>
                  <span>
                    {serieDias[Math.floor((serieDias.length - 1) / 2)]?.label}
                  </span>
                  <span>{serieDias[serieDias.length - 1]?.label}</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className={cn(panel, "flex flex-col lg:col-span-2")}>
          <CardHeader className="border-b pb-3">
            <CardTitle>Pedidos por estado</CardTitle>
            <CardDescription>Incluye anulados</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col items-center justify-center gap-5 pt-4">
            <div className="relative">
              <Donut data={estados} total={totalEstados} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold tracking-tight">
                  {totalEstados}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  pedidos
                </span>
              </div>
            </div>
            <div className="grid w-full gap-2">
              {estados.length === 0 ? (
                <p className="text-center text-xs text-muted-foreground">
                  Sin pedidos todavía.
                </p>
              ) : (
                estados.map((estado) => (
                  <div
                    key={estado.label}
                    className="flex items-center gap-2 text-xs"
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: estado.color }}
                    />
                    <span className="text-muted-foreground">
                      {estado.label}
                    </span>
                    <span className="ml-auto font-medium tabular-nums">
                      {estado.value}
                    </span>
                    <span className="w-9 text-right text-muted-foreground tabular-nums">
                      {porcentaje(estado.value)}%
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className={panel}>
          <CardHeader className="border-b pb-3">
            <CardTitle>Usuarios que más registraron</CardTitle>
            <CardDescription>
              Usuarios de TikTok con más pedidos válidos
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {topUsuarios.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Aún no hay pedidos con usuario de TikTok.
              </p>
            ) : (
              <div className="space-y-3">
                {topUsuarios.map((usuario, index) => (
                  <div key={usuario.nombre} className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-4 text-[11px] text-muted-foreground tabular-nums">
                        {index + 1}
                      </span>
                      <AvatarCliente
                        nombre={usuario.nombre}
                        avatar={usuario.avatar}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">
                          {usuario.nombre}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {usuario.pedidos}{" "}
                          {usuario.pedidos === 1 ? "pedido" : "pedidos"}
                        </p>
                      </div>
                      <p className="text-xs font-medium tabular-nums">
                        {money.format(usuario.total)}
                      </p>
                    </div>
                    <div className="ml-6 h-1.5 rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{
                          width: `${(usuario.pedidos / maxUsuario) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={panel}>
          <CardHeader className="border-b pb-3">
            <CardTitle>Códigos más registrados</CardTitle>
            <CardDescription>
              Códigos que más pedidos generaron
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {topCodigos.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Aún no hay códigos registrados.
              </p>
            ) : (
              <div className="space-y-3">
                {topCodigos.map((codigo) => (
                  <div
                    key={codigo.codigo}
                    className="flex items-center gap-3"
                  >
                    <span className="flex h-8 min-w-14 items-center justify-center rounded-lg bg-muted px-2 font-mono text-[11px] font-semibold tracking-widest">
                      {codigo.codigo}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">
                        {codigo.conjunto}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {codigo.pedidos}{" "}
                        {codigo.pedidos === 1 ? "registro" : "registros"}
                      </p>
                    </div>
                    <p className="text-xs font-medium tabular-nums">
                      {money.format(codigo.total)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className={panel}>
          <CardHeader className="border-b pb-3">
            <CardTitle>Ventas por live</CardTitle>
            <CardDescription>Pedidos según el live de TikTok</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {topVivos.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Aún no hay pedidos asociados a un live.
              </p>
            ) : (
              topVivos.map((vivo) => (
                <div key={vivo.live} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate font-medium">@{vivo.live}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {vivo.pedidos} · {money.format(vivo.total)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-violet-500"
                      style={{
                        width: `${(vivo.pedidos / maxVivo) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className={panel}>
          <CardHeader className="border-b pb-3">
            <CardTitle>Conjuntos más pedidos</CardTitle>
            <CardDescription>Prendas con más registros válidos</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {topConjuntos.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Aún no hay conjuntos registrados.
              </p>
            ) : (
              topConjuntos.map((conjunto) => (
                <div key={conjunto.conjunto} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate font-medium">
                      {conjunto.conjunto}
                    </span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {conjunto.pedidos} · {money.format(conjunto.total)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{
                        width: `${(conjunto.pedidos / maxConjunto) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
