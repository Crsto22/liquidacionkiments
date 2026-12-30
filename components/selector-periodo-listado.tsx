"use client";

import { useRef, useState } from "react";
import { Calendar, ChevronDown } from "reicon-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  periodosListado,
  rangoPeriodoListado,
  type PeriodoListado,
  type PeriodoPredefinido,
} from "@/lib/periodo-listado";
import { cn } from "@/lib/utils";

const periodos = Object.keys(periodosListado) as PeriodoPredefinido[];

export function SelectorPeriodoListado({
  periodo,
  onChange,
  className,
}: {
  periodo: PeriodoListado;
  onChange: (periodo: PeriodoListado) => void;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState({ desde: "", hasta: "" });
  const botonFiltro = useRef<HTMLButtonElement>(null);
  const personalizado = typeof periodo !== "string";
  const etiqueta = personalizado ? "Personalizado" : periodosListado[periodo];
  const descripcion = personalizado ? `${periodo.desde} al ${periodo.hasta}` : etiqueta;
  const rangoInvertido = Boolean(borrador.desde && borrador.hasta && borrador.desde > borrador.hasta);
  const puedeAplicar = Boolean(borrador.desde && borrador.hasta && !rangoInvertido);

  function abrirRango() {
    setBorrador(rangoPeriodoListado(periodo));
    setAbierto(true);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            ref={botonFiltro}
            type="button"
            aria-label={`Filtrar por fecha: ${descripcion}`}
            title={descripcion}
            className={cn(
              "flex items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
              className,
            )}
          >
            <Calendar size={16} aria-hidden="true" className="shrink-0" />
            <span className="truncate">{etiqueta}</span>
            <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="min-w-48">
          <DropdownMenuRadioGroup value={personalizado ? "personalizado" : periodo}>
            {periodos.map((opcion) => (
              <DropdownMenuRadioItem key={opcion} value={opcion} onSelect={() => onChange(opcion)}>
                {periodosListado[opcion]}
              </DropdownMenuRadioItem>
            ))}
            <DropdownMenuRadioItem value="personalizado" onSelect={abrirRango}>
              Rango personalizado
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent
          className="sm:max-w-sm"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            botonFiltro.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Rango de fechas</DialogTitle>
            <DialogDescription>Selecciona la fecha inicial y la fecha final.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!puedeAplicar) return;
              onChange(borrador);
              setAbierto(false);
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="grid min-w-0 gap-1.5">
                <Label
                  htmlFor="periodo-desde"
                  className="text-xs text-muted-foreground"
                >
                  Desde
                </Label>
                <DatePicker
                  id="periodo-desde"
                  value={borrador.desde}
                  onChange={(valor) =>
                    setBorrador((actual) => ({ ...actual, desde: valor }))
                  }
                  className="h-9"
                />
              </div>
              <div className="grid min-w-0 gap-1.5">
                <Label
                  htmlFor="periodo-hasta"
                  className="text-xs text-muted-foreground"
                >
                  Hasta
                </Label>
                <DatePicker
                  id="periodo-hasta"
                  value={borrador.hasta}
                  aria-invalid={rangoInvertido}
                  onChange={(valor) =>
                    setBorrador((actual) => ({ ...actual, hasta: valor }))
                  }
                  className="h-9"
                />
              </div>
            </div>
            {rangoInvertido && (
              <p role="alert" className="text-sm text-destructive">
                La fecha final debe ser igual o posterior a la inicial.
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">Cancelar</Button>
              </DialogClose>
              <Button type="submit" disabled={!puedeAplicar}>Aplicar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
