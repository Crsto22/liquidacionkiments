"use client";

import type { ReactNode } from "react";
import AppleActivityCard, {
  type ActivityData,
} from "@/components/kokonutui/apple-activity-card";
import MetricCard from "@/components/kokonutui/metric-card";
import SpendingRing, {
  type SpendingCategory,
} from "@/components/kokonutui/spending-ring";
import { Sparkline } from "@/components/kokonutui/sparkline";
import BarChart from "@/components/kokonutui/bar-chart";
import type { ReporteVentas } from "@/lib/reportes-types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  CartShopping,
  Chart,
  DollarCircle,
  Gift,
  Hanger,
  MoneyRecive,
  Receipt5,
  Tag,
  Users,
} from "reicon-react";

const money = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

const panel =
  "overflow-hidden rounded-2xl bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";

const avatarPalette = [
  "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  "bg-amber-500/15 text-amber-600 dark:text-amber-400",
];

function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("");
}

function AvatarCliente({
  nombre,
  className,
}: {
  nombre: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
        className,
      )}
    >
      {iniciales(nombre)}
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
  accent: string;
  cardClass?: string;
  labelClass?: string;
  destacada?: boolean;
};

const coloresEstado = [
  { name: "Pendiente", stroke: "stroke-amber-500 dark:stroke-amber-400", dot: "bg-amber-500 dark:bg-amber-400" },
  { name: "Pagado", stroke: "stroke-emerald-600 dark:stroke-emerald-500", dot: "bg-emerald-600 dark:bg-emerald-500" },
  { name: "Anulado", stroke: "stroke-rose-600 dark:stroke-rose-500", dot: "bg-rose-600 dark:bg-rose-500" },
] as const;

const coloresLive = [
  { stroke: "stroke-blue-600 dark:stroke-blue-500", dot: "bg-blue-600 dark:bg-blue-500" },
  { stroke: "stroke-rose-600 dark:stroke-rose-500", dot: "bg-rose-600 dark:bg-rose-500" },
  { stroke: "stroke-emerald-600 dark:stroke-emerald-500", dot: "bg-emerald-600 dark:bg-emerald-500" },
  { stroke: "stroke-violet-600 dark:stroke-violet-500", dot: "bg-violet-600 dark:bg-violet-500" },
];

const numero = new Intl.NumberFormat("es-PE");
const fechaCorta = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" });
const fechaCompleta = new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeZone: "UTC" });

function SinDatos({ children }: { children: string }) {
  return <p className="py-6 text-sm text-muted-foreground">{children}</p>;
}

function PanelVacio({
  titulo,
  className,
  children,
}: {
  titulo: string;
  className?: string;
  children: string;
}) {
  return (
    <Card className={cn(panel, "h-full gap-4", className)}>
      <CardHeader>
        <CardTitle className="text-sm font-medium">{titulo}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Chart size={18} aria-hidden="true" />
        </span>
        <p className="text-sm text-muted-foreground">{children}</p>
      </CardContent>
    </Card>
  );
}

function EncabezadoRanking({
  icon,
  iconClass,
  titulo,
  descripcion,
}: {
  icon: ReactNode;
  iconClass: string;
  titulo: string;
  descripcion: string;
}) {
  return (
    <CardHeader className="p-5 pb-0">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            iconClass,
          )}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <CardTitle className="text-sm font-medium">{titulo}</CardTitle>
          <CardDescription className="text-xs">{descripcion}</CardDescription>
        </div>
      </div>
    </CardHeader>
  );
}

export default function ResumenReportes({ reporte }: { reporte: ReporteVentas }) {
  const { dias, estados, usuarios, codigos, conjuntos } = reporte;
  const pedidos = estados.Pagado + estados.Pendiente + estados.Anulado;
  const ultimos = dias.slice(-8);
  const detallePendientes =
    numero.format(estados.Pendiente) +
    (estados.Pendiente === 1 ? " pendiente" : " pendientes");
  const kpis: Kpi[] = [
    {
      label: "Ingresos",
      value: money.format(reporte.ingresos),
      detail:
        numero.format(reporte.pedidosPagados) +
        (reporte.pedidosPagados === 1 ? " pedido pagado" : " pedidos pagados"),
      icon: <DollarCircle size={19} aria-hidden="true" />,
      spark: ultimos.map((dia) => dia.importe),
      iconClass: "bg-white/10 text-white",
      accent: "text-teal-300",
      cardClass:
        "border-0 bg-gradient-to-br from-[#0a1c45] via-blue-950 to-indigo-950 text-white",
      labelClass: "text-white/70",
      destacada: true,
    },
    {
      label: "Pedidos",
      value: numero.format(pedidos),
      detail: detallePendientes,
      icon: <CartShopping size={19} aria-hidden="true" />,
      spark: ultimos.map((dia) => dia.pedidos),
      iconClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
      accent: "text-sky-500",
    },
    {
      label: "Ticket promedio",
      value: reporte.pedidosPagados ? money.format(reporte.ticketPromedio) : "—",
      detail: "Por pedido pagado",
      icon: <Receipt5 size={19} aria-hidden="true" />,
      spark: ultimos.map((dia) => dia.ticket),
      iconClass: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
      accent: "text-violet-500",
    },
    {
      label: "Por cobrar",
      value: money.format(reporte.saldoPendiente),
      detail: detallePendientes,
      icon: <MoneyRecive size={19} aria-hidden="true" />,
      spark: ultimos.map((dia) => dia.porCobrar),
      iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
      accent: "text-amber-500",
    },
  ];
  const resumen = [
    { label: "Usuarios TikTok", value: reporte.usuariosTikTok, icon: <Users size={19} aria-hidden="true" />, iconClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
    { label: "Códigos únicos", value: reporte.codigosUnicos, icon: <Tag size={19} aria-hidden="true" />, iconClass: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
    { label: "Pedidos de regalo", value: reporte.regalos, icon: <Gift size={19} aria-hidden="true" />, iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  ];
  const pedidosPorEstado: SpendingCategory[] = coloresEstado.map((item) => ({ ...item, amount: estados[item.name] }))
    .filter((item) => item.amount > 0);
  const ventasPorLive: SpendingCategory[] = reporte.ventasPorLive.map(({ nombre, importe }, i) => ({
    name: nombre, amount: importe, ...coloresLive[i % coloresLive.length],
  }));
  const cumplimiento: ActivityData[] = [
    { label: "Pedidos pagados", color: "#FF2D55", colorEnd: "#FF6B8B", size: 180, current: reporte.pagadosDelPeriodo, target: reporte.vigentes, unit: "pedidos vigentes" },
    { label: "Envíos programados", color: "#A3F900", colorEnd: "#C5FF4D", size: 144, current: reporte.programados, target: reporte.pagadosDelPeriodo, unit: "pedidos pagados" },
    { label: "Envíos entregados", color: "#04C7DD", colorEnd: "#4DDFED", size: 108, current: reporte.entregados, target: reporte.programados, unit: "envíos programados" },
  ];
  const maxUsuario = usuarios[0]?.pedidos || 1;
  const maxConjunto = conjuntos[0]?.pedidos || 1;
  const inicio = new Date(reporte.desde + "T00:00:00Z");
  const fin = new Date(reporte.hasta + "T00:00:00Z");
  const diarioContinuo = dias.length === (fin.getTime() - inicio.getTime()) / 86_400_000 + 1;
  return (
    <div className="min-w-0 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card
            key={kpi.label}
            className={cn(
              panel,
              "relative gap-0 py-0 transition-shadow hover:shadow-md",
              kpi.cardClass,
            )}
          >
            {kpi.destacada && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-14 size-56 rounded-full bg-sky-400/20 blur-3xl"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 -left-16 size-56 rounded-full bg-indigo-500/20 blur-3xl"
                />
              </>
            )}
            <CardContent className="relative flex h-full flex-col justify-between gap-5 p-5">
              <div className="flex items-start justify-between gap-3">
                <span
                  className={cn(
                    "flex size-10 items-center justify-center rounded-xl",
                    kpi.iconClass,
                  )}
                >
                  {kpi.icon}
                </span>
                <Sparkline data={kpi.spark} className={kpi.accent} />
              </div>
              <div className="min-w-0">
                <p
                  className={cn(
                    "text-xs font-medium",
                    kpi.labelClass ?? "text-muted-foreground",
                  )}
                >
                  {kpi.label}
                </p>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-[1.7rem]">
                  {kpi.value}
                </p>
                <p
                  className={cn(
                    "mt-1 text-[11px]",
                    kpi.labelClass ?? "text-muted-foreground",
                  )}
                >
                  {kpi.detail}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {resumen.map((item) => (
          <Card
            key={item.label}
            className={cn(panel, "gap-0 py-0 transition-shadow hover:shadow-md")}
          >
            <CardContent className="flex h-full items-center gap-3 p-4">
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  item.iconClass,
                )}
              >
                {item.icon}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  {item.label}
                </p>
                <p className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums">
                  {numero.format(item.value)}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        {reporte.ingresos === 0 ? (
          <PanelVacio titulo="Ventas pagadas por día" className="xl:col-span-3">
            Sin ventas pagadas en el periodo.
          </PanelVacio>
        ) : diarioContinuo ? (
          <MetricCard
            key={reporte.desde + "/" + reporte.hasta + "/" + (reporte.usuarioId ?? "")}
            label="Ventas pagadas por día"
            segments={["Ventas pagadas"]}
            data={dias.map((dia) => ({ date: dia.fecha, parts: [dia.importe] }))}
            events={[]}
            periods={[dias.length]}
            defaultPeriod={dias.length}
            format="currency"
            maximumFractionDigits={2}
            currency="PEN"
            className={cn("h-full max-w-none rounded-2xl border-0 p-5 xl:col-span-3", panel)}
          />
        ) : (
          <BarChart title="Ventas pagadas por día" data={dias.filter((dia) => dia.importe > 0).map((dia) => {
            const fecha = new Date(dia.fecha + "T00:00:00Z");
            return { label: fechaCorta.format(fecha), detalle: fechaCompleta.format(fecha), importe: dia.importe };
          })} minBarWidth={15} labelInterval={5} className={cn("h-full rounded-2xl border-0 xl:col-span-3", panel)} />
        )}

        {pedidosPorEstado.length > 0 ? (
          <SpendingRing key={pedidosPorEstado.map(({ name }) => name).join("/")}
            title="Pedidos por estado" categories={pedidosPorEstado} format="number" showChange={false}
            className={cn("h-full max-w-none rounded-2xl border-0 p-5 xl:col-span-2", panel)} />
        ) : (
          <PanelVacio titulo="Pedidos por estado" className="xl:col-span-2">
            Sin pedidos en el periodo.
          </PanelVacio>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        {ventasPorLive.length > 0 ? (
          <SpendingRing key={ventasPorLive.map(({ name }) => name).join("/")}
            title="Ventas por live" categories={ventasPorLive} currency="PEN" showChange={false} fractionDigits={2}
            className={cn("h-full max-w-none rounded-2xl border-0 p-5 xl:col-span-2", panel)} />
        ) : (
          <PanelVacio titulo="Ventas por live" className="xl:col-span-2">
            Sin ventas pagadas en el periodo.
          </PanelVacio>
        )}
        <AppleActivityCard
          title="Cumplimiento del periodo"
          description="Avance de pago y envío de los pedidos registrados"
          activities={cumplimiento}
          className={cn(
            "h-full max-w-none rounded-2xl border-0 p-5 xl:col-span-3",
            panel,
          )}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className={cn(panel, "flex h-full flex-col gap-0 py-0")}>
          <EncabezadoRanking
            icon={<Users size={17} aria-hidden="true" />}
            iconClass="bg-blue-500/10 text-blue-600 dark:text-blue-400"
            titulo="Usuarios de TikTok con más pedidos"
            descripcion="Usuarios de TikTok con más pedidos válidos"
          />
          <CardContent className="flex-1 space-y-3 p-5 pt-4">
            {usuarios.length === 0 && <SinDatos>Sin pedidos asociados a usuarios de TikTok.</SinDatos>}
            {usuarios.map((usuario, index) => (
              <div key={usuario.id} className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-4 text-[11px] text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <AvatarCliente
                    nombre={usuario.nombre}
                    className={avatarPalette[index % avatarPalette.length]}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">
                      {usuario.nombre}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {numero.format(usuario.pedidos)} pedidos
                    </p>
                  </div>
                  <p className="text-xs font-medium tabular-nums">
                    {money.format(usuario.importe)}
                  </p>
                </div>
                <div className="ml-6 h-1.5 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                    style={{
                      width: `${(usuario.pedidos / maxUsuario) * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className={cn(panel, "flex h-full flex-col gap-0 py-0")}>
          <EncabezadoRanking
            icon={<Tag size={17} aria-hidden="true" />}
            iconClass="bg-violet-500/10 text-violet-600 dark:text-violet-400"
            titulo="Códigos más registrados"
            descripcion="Códigos que más pedidos generaron"
          />
          <CardContent className="flex-1 space-y-3 p-5 pt-4">
            {codigos.length === 0 && <SinDatos>Sin códigos registrados en el periodo.</SinDatos>}
            {codigos.map((codigo) => (
              <div key={codigo.nombre} className="flex items-center gap-3">
                <span className="flex h-8 min-w-16 items-center justify-center rounded-xl bg-muted px-2 font-mono text-[11px] font-semibold tracking-wider">
                  {codigo.nombre}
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
                  {money.format(codigo.importe)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className={cn(panel, "flex h-full flex-col gap-0 py-0")}>
          <EncabezadoRanking
            icon={<Hanger size={17} aria-hidden="true" />}
            iconClass="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            titulo="Conjuntos más pedidos"
            descripcion="Prendas con más registros válidos"
          />
          <CardContent className="flex-1 space-y-4 p-5 pt-4">
            {conjuntos.length === 0 && <SinDatos>Sin conjuntos registrados en el periodo.</SinDatos>}
            {conjuntos.map((conjunto) => (
              <div key={conjunto.nombre} className="space-y-1">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="truncate font-medium">
                    {conjunto.nombre}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {conjunto.pedidos} · {money.format(conjunto.importe)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                    style={{
                      width: `${(conjunto.pedidos / maxConjunto) * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
