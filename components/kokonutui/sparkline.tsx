import { cn } from "@/lib/utils";

export function Sparkline({ data, className, label }: { data: number[]; className?: string; label?: string }) {
  if (!data.length) return null;

  const width = 64;
  const height = 32;
  const min = Math.min(...data);
  const range = Math.max(...data) - min || 1;
  const points = data.map((value, index) => {
    const x = index * width / Math.max(1, data.length - 1);
    const y = height - 3 - (value - min) / range * (height - 6);
    return x.toFixed(2) + "," + y.toFixed(2);
  }).join(" ");

  return (
    <svg
      viewBox="0 0 64 32"
      className={cn("h-8 w-16 shrink-0", className)}
      fill="none"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {label && <title>{label}</title>}
      {data.length === 1
        ? <circle cx={width / 2} cy={height / 2} r={2.5} fill="currentColor" />
        : <polyline points={points} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
