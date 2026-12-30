"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, CloseCircle, Search } from "reicon-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Input } from "@/components/ui/input";
import {
  navegacionPerfil,
  navegacionPrincipal,
  type ItemNavegacion,
} from "@/components/dashboard-navegacion";
import { useAuth } from "@/lib/auth/auth-context";
import { puedeVerModuloLiquidaciones } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function coincide(opcion: ItemNavegacion, terminos: string[]) {
  if (terminos.length === 0) return true;
  const contenido = normalizar(
    [
      opcion.label,
      opcion.descripcion ?? "",
      ...(opcion.palabrasClave ?? []),
      opcion.href,
    ].join(" "),
  );
  return terminos.every((termino) => contenido.includes(termino));
}

const tecla =
  "inline-flex h-5 min-w-5 items-center justify-center rounded border bg-muted/50 px-1.5 font-sans text-[10px] font-medium text-muted-foreground";

function ContenidoBusqueda({ onCerrar }: { onCerrar: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const [consulta, setConsulta] = useState("");
  const [activo, setActivo] = useState(0);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const opciones = useMemo(
    () =>
      [...navegacionPrincipal, navegacionPerfil].filter((item) =>
        puedeVerModuloLiquidaciones(item.href, user?.rol),
      ),
    [user?.rol],
  );

  const terminos = normalizar(consulta).trim().split(/\s+/).filter(Boolean);
  const resultados = opciones.filter((opcion) =>
    coincide(opcion, terminos),
  );

  useEffect(() => {
    refs.current[activo]?.scrollIntoView({ block: "nearest" });
  }, [activo]);

  function cambiarConsulta(valor: string) {
    setConsulta(valor);
    setActivo(0);
  }

  function abrir(opcion: ItemNavegacion) {
    onCerrar();
    if (opcion.href !== pathname) router.push(opcion.href);
  }

  function manejarTecla(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (resultados.length === 0) return;
      setActivo((actual) => (actual + 1) % resultados.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (resultados.length === 0) return;
      setActivo(
        (actual) => (actual - 1 + resultados.length) % resultados.length,
      );
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const opcion = resultados[activo];
      if (opcion) abrir(opcion);
    }
  }

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-center gap-2.5 border-b px-4">
        <Search
          size={18}
          aria-hidden="true"
          className="shrink-0 text-muted-foreground"
        />
        <Input
          autoFocus
          value={consulta}
          onChange={(event) => cambiarConsulta(event.target.value)}
          onKeyDown={manejarTecla}
          placeholder="Buscar secciones, opciones..."
          aria-label="Buscar secciones y opciones"
          className="h-12 flex-1 border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 md:text-sm dark:bg-transparent"
        />
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar búsqueda"
          className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <CloseCircle size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[min(56vh,420px)] overflow-y-auto p-2">
        <p className="px-2 pt-1 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {consulta.trim()
            ? `Resultados (${resultados.length})`
            : "Opciones disponibles"}
        </p>

        {resultados.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Search size={18} aria-hidden="true" />
            </span>
            <p className="text-sm font-medium">Sin resultados</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              No encontramos opciones para “{consulta.trim()}”. Prueba con
              «pedidos», «envíos» o «reportes».
            </p>
          </div>
        ) : (
          <div
            className="flex flex-col gap-0.5"
            role="listbox"
            aria-label="Opciones disponibles"
          >
            {resultados.map((opcion, indice) => {
              const Icon = opcion.icon;
              const actual = pathname === opcion.href;
              const seleccionada = indice === activo;
              return (
                <button
                  key={opcion.href}
                  ref={(elemento) => {
                    refs.current[indice] = elemento;
                  }}
                  type="button"
                  role="option"
                  aria-selected={seleccionada}
                  onMouseEnter={() => setActivo(indice)}
                  onMouseMove={() => {
                    if (!seleccionada) setActivo(indice);
                  }}
                  onClick={() => abrir(opcion)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors outline-none",
                    seleccionada
                      ? "bg-zinc-200/70 text-foreground dark:bg-white/10"
                      : "text-foreground hover:bg-muted/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl bg-background ring-1 ring-black/5 transition-colors dark:ring-white/10",
                      seleccionada ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    <Icon size={18} weight="Filled" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {opcion.label}
                    </span>
                    {opcion.descripcion && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {opcion.descripcion}
                      </span>
                    )}
                  </span>
                  {actual ? (
                    <span className="shrink-0 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                      Actual
                    </span>
                  ) : (
                    <ArrowRight
                      size={15}
                      aria-hidden="true"
                      className={cn(
                        "shrink-0 text-muted-foreground transition-opacity",
                        seleccionada ? "opacity-100" : "opacity-0",
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t px-4 py-2.5 text-[11px] text-muted-foreground">
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden items-center gap-1.5 sm:flex">
            <kbd className={tecla}>↑</kbd>
            <kbd className={tecla}>↓</kbd>
            Navegar
          </span>
          <span className="hidden items-center gap-1.5 sm:flex">
            <kbd className={tecla}>↵</kbd>
            Abrir
          </span>
          <span className="sm:hidden">Toca para abrir una opción</span>
        </div>
        <span className="shrink-0">
          {resultados.length}{" "}
          {resultados.length === 1 ? "opción" : "opciones"}
        </span>
      </div>
    </div>
  );
}

function useEsMovil() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(max-width: 1023px)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 1023px)").matches,
    () => false,
  );
}

export function BuscarModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const esMovil = useEsMovil();

  if (esMovil) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="gap-0 rounded-t-3xl p-0 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Buscar en el sistema</SheetTitle>
            <SheetDescription>
              Busca secciones y opciones disponibles.
            </SheetDescription>
          </SheetHeader>
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/25"
          />
          {open && <ContenidoBusqueda onCerrar={() => onOpenChange(false)} />}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="grid-cols-1 gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-xl"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Buscar en el sistema</DialogTitle>
          <DialogDescription>
            Busca secciones y opciones disponibles.
          </DialogDescription>
        </DialogHeader>
        {open && <ContenidoBusqueda onCerrar={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
