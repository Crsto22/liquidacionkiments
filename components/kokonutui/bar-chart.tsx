"use client";

import { MotionConfig, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export interface BarChartDatum {
  label: string;
  detalle?: string;
  importe: number;
}

interface BarChartProps {
  title: string;
  data: BarChartDatum[];
  minBarWidth?: number;
  labelInterval?: number;
  className?: string;
}

function buildTicks(maxValue: number) {
  const rough = (maxValue || 4) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const residual = rough / magnitude;
  const factor = [1, 2, 2.5, 5, 10].find((value) => value >= residual) ?? 10;
  const step = factor * magnitude;
  const count = Math.ceil((maxValue || 4) / step);
  return {
    max: count * step,
    ticks: Array.from({ length: count + 1 }, (_, i) => i * step),
  };
}

const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
const axis = new Intl.NumberFormat("es-PE", { notation: "compact", maximumFractionDigits: 2 });

export default function BarChart({ title, data, minBarWidth = 52, labelInterval = 1, className }: BarChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const total = data.reduce((suma, dato) => suma + dato.importe, 0);
  const { max, ticks } = buildTicks(data.reduce((mayor, dato) => Math.max(mayor, dato.importe), 0));
  const tieneImportes = total > 0;
  const active = activeIndex === null ? undefined : data[activeIndex];

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn("flex h-full w-full flex-col rounded-3xl border border-zinc-200 bg-white p-5 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100", className)}>
        <h2 className="font-heading text-base leading-snug font-medium">{title}</h2>
        <div className="mt-4">
          <p className="text-2xl font-semibold tracking-tight tabular-nums">
            {money.format(active?.importe ?? total)}
          </p>
          <p className="min-h-4 text-xs text-muted-foreground">
            {active?.detalle ?? active?.label ?? (tieneImportes ? "Total del período" : "Sin ventas pagadas en el período")}
          </p>
        </div>
        {tieneImportes && <div className="mt-5 flex-1 overflow-x-auto">
          <div className="flex min-w-0 items-end gap-2" style={{ minWidth: data.length > 6 ? data.length * minBarWidth + 42 : undefined }}>
            <div aria-hidden="true" className="relative h-48 w-10 shrink-0 text-right text-[10px] text-muted-foreground tabular-nums">
              <div className="absolute inset-x-0 top-0 bottom-6">
                {ticks.map((tick) => (
                  <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: (1 - tick / max) * 100 + "%" }}>
                    {axis.format(tick)}
                  </span>
                ))}
              </div>
            </div>
            <div className="relative h-48 min-w-0 flex-1">
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bottom-6">
                {ticks.map((tick) => (
                  <div key={tick} className="absolute inset-x-0 border-t border-border/60" style={{ top: (1 - tick / max) * 100 + "%" }} />
                ))}
              </div>
              <div className="absolute inset-0 flex gap-1.5 sm:gap-2">
                {data.map((dato, index) => (
                  <button
                    key={(dato.detalle ?? dato.label)}
                    type="button"
                    title={(dato.detalle ?? dato.label) + " · " + money.format(dato.importe)}
                    aria-label={(dato.detalle ?? dato.label) + " · " + money.format(dato.importe)}
                    aria-pressed={activeIndex === index}
                    className="flex h-full min-w-0 flex-1 cursor-pointer flex-col rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50"
                    onFocus={() => setActiveIndex(index)}
                    onClick={() => setActiveIndex(index)}
                    onPointerEnter={(event) => { if (event.pointerType === "mouse") setActiveIndex(index); }}
                    onPointerLeave={(event) => { if (event.pointerType === "mouse") setActiveIndex(null); }}
                    onBlur={() => setActiveIndex(null)}
                  >
                    <div className="flex h-[calc(100%-1.5rem)] items-end justify-center">
                      <motion.div
                        aria-hidden="true"
                        className="w-full max-w-[38px] origin-bottom rounded-lg bg-gradient-to-t from-blue-600 via-blue-500 to-sky-400"
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1, opacity: activeIndex === null || activeIndex === index ? 1 : 0.45 }}
                        style={{ height: dato.importe / max * 100 + "%" }}
                      />
                    </div>
                    <span className="flex h-6 items-center justify-center text-[11px] text-muted-foreground">
                      {(index % labelInterval === 0 || index === data.length - 1) && dato.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>}
      </div>
    </MotionConfig>
  );
}
