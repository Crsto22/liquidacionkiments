"use client";

import { useEffect, useState } from "react";
import type { Matcher } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { Calendar as CalendarIcon } from "reicon-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type DatePickerProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
};

function parseISO(valor?: string): Date | undefined {
  if (!valor) return undefined;
  const [year, month, day] = valor.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return undefined;
  const fecha = new Date(year, month - 1, day, 12);
  if (
    fecha.getFullYear() !== year ||
    fecha.getMonth() !== month - 1 ||
    fecha.getDate() !== day
  ) {
    return undefined;
  }
  return fecha;
}

function aISO(fecha: Date) {
  const year = fecha.getFullYear();
  const month = String(fecha.getMonth() + 1).padStart(2, "0");
  const day = String(fecha.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function hoyISO() {
  return aISO(new Date());
}

function formatearFecha(fecha: Date) {
  return fecha.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  disabled = false,
  placeholder = "Seleccionar fecha",
  className,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
}: DatePickerProps) {
  const [abierto, setAbierto] = useState(false);
  const [hoy, setHoy] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setHoy(hoyISO()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const seleccionada = parseISO(value);
  const minimo = parseISO(min);
  const maximo = parseISO(max);
  const restricciones: Matcher[] = [];
  if (minimo) restricciones.push({ before: minimo });
  if (maximo) restricciones.push({ after: maximo });
  const disabledMatcher = restricciones.length > 0 ? restricciones : undefined;
  const puedeElegirHoy = Boolean(
    hoy && (!min || hoy >= min) && (!max || hoy <= max),
  );

  function seleccionar(fecha: Date | undefined) {
    if (!fecha) return;
    onChange(aISO(fecha));
    setAbierto(false);
  }

  function elegirHoy() {
    if (!hoy || !puedeElegirHoy) return;
    onChange(hoy);
    setAbierto(false);
  }

  return (
    <Popover
      open={abierto}
      onOpenChange={(open) => {
        if (!disabled) setAbierto(open);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          data-empty={!seleccionada}
          aria-invalid={ariaInvalid}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          className={cn(
            "h-8 w-full justify-start gap-2 rounded-lg border-input bg-transparent px-2.5 text-left text-base font-normal hover:bg-muted/40 aria-expanded:bg-muted/40 data-[empty=true]:text-muted-foreground md:text-sm dark:bg-input/30 dark:hover:bg-input/40 dark:aria-expanded:bg-input/40",
            className,
          )}
        >
          <CalendarIcon
            size={15}
            aria-hidden="true"
            className="text-muted-foreground"
          />
          <span className="truncate">
            {seleccionada ? formatearFecha(seleccionada) : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto gap-0 rounded-2xl p-0">
        <Calendar
          mode="single"
          selected={seleccionada}
          defaultMonth={seleccionada}
          onSelect={seleccionar}
          locale={es}
          disabled={disabledMatcher}
          startMonth={minimo}
          endMonth={maximo}
          className="[--cell-size:--spacing(9)]"
        />
        <div className="flex items-center justify-end border-t px-2 py-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={elegirHoy}
            disabled={!puedeElegirHoy}
            className="h-7 rounded-full px-3 text-xs"
          >
            Hoy
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
