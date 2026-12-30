"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { CheckCircle, Clock, Gear, Gift, Hanger, Hanger2, Tag, Tshirt, Whatsapp } from "reicon-react";
import { FotoCliente } from "@/components/foto-cliente";
import { useClientePorCodigo } from "@/components/selector-cliente-pedido";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { authFetch } from "@/lib/auth/auth-fetch";
import { usePedidos } from "@/lib/pedidos-provider";
import { usePreferenciasFormularioPedido } from "@/lib/preferencias-formulario-pedido";
import type { RegistroPedido } from "@/lib/pedidos-types";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const money = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  maximumFractionDigits: 0,
});

type ProductoCatalogo = {
  id: number;
  nombre: string;
  slug: string;
  precio: number;
  imagen: string;
  color: string;
};

const colores = [
  { nombre: "Beige", hex: "#d9c3a5" },
  { nombre: "Negro", hex: "#1f1f1f" },
  { nombre: "Blanco", hex: "#f5f5f5" },
  { nombre: "Lila", hex: "#b9a7e6" },
  { nombre: "Rosa", hex: "#f3a6b8" },
  { nombre: "Rojo", hex: "#d64545" },
  { nombre: "Azul", hex: "#4f7cff" },
  { nombre: "Verde", hex: "#3fa66b" },
  { nombre: "Marrón", hex: "#7b4b2a" },
  { nombre: "Gris", hex: "#9ca3af" },
];

const tiposPrenda = [
  { nombre: "Blazer", icon: Tshirt },
  { nombre: "Pantalón", icon: Hanger2 },
  { nombre: "Otro", icon: Tag },
];

type OrigenPedido = Pick<RegistroPedido, "cliente" | "live" | "liveSalaId" | "tiktokId" | "comentarioId" | "fotoUrl" | "fotoUrls">;

export function useFormularioPedido({
  codigo, onCodigoChange, origen, clienteComentario, reservasCodigo = 0,
  onRegistrado, mostrarTitulo = true, mostrarCabecera = true, className,
}: {
  codigo: string;
  onCodigoChange: (codigo: string) => void;
  origen?: OrigenPedido;
  clienteComentario?: { nombre: string; foto?: string };
  reservasCodigo?: number;
  onRegistrado: () => void;
  mostrarTitulo?: boolean;
  mostrarCabecera?: boolean;
  className?: string;
}) {
  const { registrarPedido } = usePedidos();
  const busqueda = useClientePorCodigo(codigo, !origen?.tiktokId, !clienteComentario);
  const nombreCliente = busqueda.cliente?.nombre ?? clienteComentario?.nombre;
  const [guardandoPedido, setGuardandoPedido] = useState(false);
  const guardando = useRef(false);
  const intentoRegistro = useRef<{ contenido: string; clave: string } | null>(null);
  const codigoId = useId();
  const conjuntoId = useId();
  const precioId = useId();
  const [conjunto, setConjunto] = useState("");
  const [historial, setHistorial] = useState<string[]>([
    "Blazer beige",
    "Conjunto lila",
    "Vestido floral",
    "Pantalón palazzo",
  ]);
  const [color, setColor] = useState("");
  const [tipo, setTipo] = useState("");
  const [talla, setTalla] = useState("");
  const [precio, setPrecio] = useState("");
  const [regalo, setRegalo] = useState(false);
  const [historialPrecios, setHistorialPrecios] = useState<number[]>([
    85, 80, 120, 150,
  ]);
  const [ajustesAbierto, setAjustesAbierto] = useState(false);
  const { campos: { color: mostrarColor, talla: mostrarTalla, tipo: mostrarTipo }, cambiarCampo } =
    usePreferenciasFormularioPedido();
  const [catalogoAbierto, setCatalogoAbierto] = useState(false);
  const [productosCatalogo, setProductosCatalogo] = useState<ProductoCatalogo[]>(
    [],
  );
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);
  const [productoSeleccionado, setProductoSeleccionado] =
    useState<ProductoCatalogo | null>(null);

  async function cargarCatalogo() {
    setCargandoCatalogo(true);
    setErrorCatalogo(null);

    try {
      const response = await authFetch("/api/kiments/productos", {
        cache: "no-store",
      });
      const data = (await response.json()) as {
        productos?: ProductoCatalogo[];
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error ?? data.message ?? `Error ${response.status}`,
        );
      }

      setProductosCatalogo(data.productos ?? []);
    } catch (error) {
      setErrorCatalogo(
        error instanceof Error
          ? error.message
          : "No se pudieron cargar los conjuntos.",
      );
    } finally {
      setCargandoCatalogo(false);
    }
  }

  function abrirCatalogo() {
    setCatalogoAbierto(true);
    if (productosCatalogo.length === 0 && !cargandoCatalogo) {
      void cargarCatalogo();
    }
  }

  function elegirProducto(producto: ProductoCatalogo) {
    setConjunto(producto.nombre);
    setProductoSeleccionado(producto);
    setCatalogoAbierto(false);
  }

  const codigoValido = /^\d{4}$/.test(codigo);
  const formularioValido =
    codigoValido &&
    !busqueda.bloqueado &&
    conjunto.trim().length > 0 &&
    (regalo || Number(precio) > 0);

  async function registrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formularioValido || guardando.current) return;

    const input = {
      ...origen, clienteId: busqueda.cliente?.id,
      codigo, conjunto: conjunto.trim(),
      tipo: mostrarTipo ? tipo : "", color: mostrarColor ? color : "", talla: mostrarTalla ? talla : "",
      total: regalo ? 0 : Number(precio), regalo,
    };
    const contenido = JSON.stringify(input);
    if (intentoRegistro.current?.contenido !== contenido) {
      intentoRegistro.current = { contenido, clave: crypto.randomUUID() };
    }
    guardando.current = true;
    setGuardandoPedido(true);

    try {
      const pedido = await registrarPedido({ ...input, claveRegistro: intentoRegistro.current.clave });
      intentoRegistro.current = null;
      setHistorial((prev) => [input.conjunto, ...prev.filter((item) =>
        item.toLowerCase() !== input.conjunto.toLowerCase(),
      )].slice(0, 15));
      if (!regalo) {
        setHistorialPrecios((prev) => [input.total, ...prev.filter((valor) => valor !== input.total)].slice(0, 15));
      }
      busqueda.reiniciar();
      onRegistrado();
      onCodigoChange("");
      setConjunto("");
      setColor("");
      setTipo("");
      setTalla("");
      setPrecio("");
      setRegalo(false);
      setProductoSeleccionado(null);
      toast.success("Pedido registrado", { description: "#" + pedido.numero + " · " + pedido.estado });
    } catch (error) {
      toast.error("No se pudo registrar el pedido", {
        description: error instanceof Error ? error.message : "Intenta nuevamente.",
      });
    } finally {
      guardando.current = false;
      setGuardandoPedido(false);
    }
  }


  const ajustes = (
    <Popover open={ajustesAbierto} onOpenChange={setAjustesAbierto}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Ajustes"
              title="Ajustes"
              className="size-7 text-muted-foreground"
            >
              <Gear
                size={16}
                weight="Filled"
                className={cn(
                  "transition-transform duration-300",
                  ajustesAbierto && "rotate-90",
                )}
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 p-0 ring-0">
            <div className="space-y-3 p-4">
              <p className="text-xs font-medium">Campos del formulario</p>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-4 px-1 py-2">
                  <div>
                    <p className="text-xs font-medium">Color</p>
                    <p className="text-[11px] text-muted-foreground">
                      Mostrar selector de color
                    </p>
                  </div>
                  <Switch
                    checked={mostrarColor}
                    onCheckedChange={(checked) => {
                      cambiarCampo("color", checked);
                      if (!checked) setColor("");
                    }}
                    aria-label="Mostrar color"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 px-1 py-2">
                  <div>
                    <p className="text-xs font-medium">Talla</p>
                    <p className="text-[11px] text-muted-foreground">
                      Mostrar selector de talla
                    </p>
                  </div>
                  <Switch
                    checked={mostrarTalla}
                    onCheckedChange={(checked) => {
                      cambiarCampo("talla", checked);
                      if (!checked) setTalla("");
                    }}
                    aria-label="Mostrar talla"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 px-1 py-2">
                  <div>
                    <p className="text-xs font-medium">Tipo de prenda</p>
                    <p className="text-[11px] text-muted-foreground">
                      Mostrar blazer, pantalón u otro
                    </p>
                  </div>
                  <Switch
                    checked={mostrarTipo}
                    onCheckedChange={(checked) => {
                      cambiarCampo("tipo", checked);
                      if (!checked) setTipo("");
                    }}
                    aria-label="Mostrar tipo de prenda"
                  />
                </div>
              </div>
            </div>
          </PopoverContent>
    </Popover>
  );

  const formulario = (
    <Card
      className={cn(
        "gap-0 overflow-hidden bg-transparent py-0 ring-0 dark:bg-transparent dark:ring-0",
        className,
      )}
    >
      {mostrarCabecera && (
        <div className={cn("flex items-center gap-2 px-4 py-3", mostrarTitulo ? "justify-between" : "justify-end")}>
          {mostrarTitulo && <p className="text-sm font-semibold">Registrar pedido</p>}
          {ajustes}
        </div>
      )}

      <form onSubmit={registrar}>
        <fieldset disabled={guardandoPedido} className="min-w-0 space-y-4 p-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={codigoId}>Código del cliente</Label>
            {codigoValido && nombreCliente && reservasCodigo > 0 && (
              <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle size={12} />
                Reservas con este código
                <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-semibold tabular-nums">
                  {reservasCodigo}
                </span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              {nombreCliente ? (
                <div className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2" aria-hidden="true">
                  <FotoCliente
                    nombre={nombreCliente}
                    id={busqueda.cliente?.id}
                    disponible={Boolean(busqueda.cliente?.fotoRuta)}
                    fotoDirecta={busqueda.cliente ? undefined : clienteComentario?.foto}
                    size={24}
                  />
                </div>
              ) : (
                <Whatsapp
                  size={15}
                  weight="Filled"
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                />
              )}
              <Input
                id={codigoId}
                value={codigo}
                onChange={(event) => {
                  const valor = event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 4);
                  if (valor !== codigo) busqueda.reiniciar();
                  onCodigoChange(valor);
                }}
                placeholder="9999"
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
                className={cn("h-11 w-full rounded-xl pr-3 font-mono text-[15px] tracking-[0.45em]", nombreCliente ? "pl-10" : "pl-9")}
                required
              />
            </div>

            {nombreCliente && (
              <div
                className="flex h-11 max-w-[45%] shrink-0 items-center gap-1 rounded-xl bg-muted/60 px-2.5 text-xs"
                aria-live="polite"
              >
                <span
                  className="min-w-0 truncate font-medium text-foreground"
                  title={nombreCliente}
                >
                  {nombreCliente}
                </span>
                {busqueda.cambiar && (
                  <span className="shrink-0">{busqueda.cambiar}</span>
                )}
              </div>
            )}
          </div>
          {busqueda.opciones}
          {busqueda.error}
        </div>

        <div className="@container space-y-2">
          {catalogoAbierto ? (
            <Carousel
              opts={{ align: "start", dragFree: true }}
              className="w-full"
            >
              <div className="mb-2 flex items-center gap-2">
                <Label>Elegir prenda</Label>
                <div className="ml-auto flex items-center gap-1">
                  <CarouselPrevious size="icon-xs" className="static" />
                  <CarouselNext size="icon-xs" className="static" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setCatalogoAbierto(false)}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>

              {cargandoCatalogo ? (
                <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                  <Spinner className="size-5 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    Cargando catálogo...
                  </p>
                </div>
              ) : errorCatalogo ? (
                <div className="rounded-lg border border-border/60 p-4 text-center">
                  <p className="text-xs font-medium">
                    No se pudo cargar el catálogo
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {errorCatalogo}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-3"
                    onClick={() => void cargarCatalogo()}
                  >
                    Reintentar
                  </Button>
                </div>
              ) : productosCatalogo.length === 0 ? (
                <p className="rounded-lg border border-border/60 p-4 text-center text-xs text-muted-foreground">
                  No hay prendas disponibles.
                </p>
              ) : (
                <CarouselContent className="-ml-2 py-1">
                  {productosCatalogo.map((producto, index) => (
                    <CarouselItem
                      key={producto.id}
                      className="pl-2"
                      style={{ flex: "0 0 96px" }}
                    >
                      <button
                        type="button"
                        onClick={() => elegirProducto(producto)}
                        className="group animate-in fade-in-0 zoom-in-95 w-full text-left"
                        style={{
                          animationDelay: `${Math.min(index, 9) * 25}ms`,
                          animationFillMode: "both",
                        }}
                      >
                        <div className="relative aspect-square w-full overflow-hidden rounded-lg border bg-muted">
                          {producto.imagen ? (
                            <Image
                              src={producto.imagen}
                              alt={producto.nombre}
                              fill
                              sizes="(min-width: 1536px) 12vw, 22vw"
                              className="object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <span className="flex size-full items-center justify-center text-muted-foreground">
                              <Tshirt size={22} />
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-[11px] font-medium">
                          {producto.nombre}
                        </p>
                      </button>
                    </CarouselItem>
                  ))}
                </CarouselContent>
              )}
            </Carousel>
          ) : (
            <>
              <Label htmlFor={conjuntoId}>Nombre del conjunto</Label>
              <div className="relative">
            {productoSeleccionado && (
              <span className="pointer-events-none absolute left-1.5 top-1/2 size-7 -translate-y-1/2 overflow-hidden rounded-md bg-muted ring-1 ring-border">
                {productoSeleccionado.imagen ? (
                  <Image
                    src={productoSeleccionado.imagen}
                    alt={productoSeleccionado.nombre}
                    width={28}
                    height={28}
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center text-muted-foreground">
                    <Tshirt size={14} />
                  </span>
                )}
              </span>
            )}
            <Input
              id={conjuntoId}
              value={conjunto}
              onChange={(event) => {
                setConjunto(event.target.value);
                if (
                  productoSeleccionado &&
                  event.target.value !== productoSeleccionado.nombre
                ) {
                  setProductoSeleccionado(null);
                }
              }}
              placeholder="Blazer oversize"
              className={cn("h-10 pr-10", productoSeleccionado && "pl-10")}
              required
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Elegir prenda"
              title="Elegir prenda"
              onClick={abrirCatalogo}
              className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground"
            >
              <Hanger size={16} />
            </Button>
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span
              className="flex shrink-0 items-center text-muted-foreground"
              title="Historial"
            >
              <Clock size={12} aria-label="Historial" />
            </span>
            <Carousel
              opts={{ align: "start", dragFree: true }}
              className="min-w-0 flex-1"
            >
              <CarouselContent className="-ml-1.5 py-0.5">
                {historial.map((nombre) => (
                  <CarouselItem
                    key={nombre}
                    className="basis-auto pl-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setConjunto(nombre);
                        setProductoSeleccionado(null);
                      }}
                      className="rounded-full border border-border/70 bg-background px-2 py-0.5 text-[11px] whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {nombre}
                    </button>
                  </CarouselItem>
                ))}
              </CarouselContent>
            </Carousel>
          </div>
            </>
          )}
        </div>

        {mostrarColor && (
        <div className="min-w-0 space-y-2">
          <Carousel
            opts={{ align: "start", dragFree: true }}
            className="w-full min-w-0"
          >
            <div className="mb-2 flex items-center gap-2">
              <Label>Color</Label>
              <span className="truncate text-[11px] text-muted-foreground">
                {color ? `Seleccionado: ${color}` : "Elige un color"}
              </span>
              <div className="ml-auto flex items-center gap-1">
                <CarouselPrevious size="icon-xs" className="static" />
                <CarouselNext size="icon-xs" className="static" />
              </div>
            </div>

            <CarouselContent className="-ml-2 py-1">
              {colores.map((opcion) => {
                const activo = color === opcion.nombre;
                return (
                  <CarouselItem
                    key={opcion.nombre}
                    className="basis-auto pl-2"
                  >
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => {
                            setColor(opcion.nombre);
                          }}
                          aria-label={opcion.nombre}
                          aria-pressed={activo}
                          className={cn(
                            "mx-auto flex size-11 items-center justify-center rounded-full ring-2 ring-transparent transition",
                            activo
                              ? "ring-foreground"
                              : "hover:ring-border",
                          )}
                        >
                          <span
                            className="size-9 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                            style={{ backgroundColor: opcion.hex }}
                          />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>{opcion.nombre}</TooltipContent>
                    </Tooltip>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
          </Carousel>
        </div>
        )}

        {(mostrarTalla || mostrarTipo) && (
        <div
          className={cn(
            "grid gap-3",
            mostrarTalla && mostrarTipo ? "grid-cols-2" : "grid-cols-1",
          )}
        >
          {mostrarTalla && (
          <div className="min-w-0 space-y-2">
            <Label>Talla</Label>
            <div className="grid grid-cols-4 gap-1.5">
              {["XS", "S", "M", "L"].map((opcion) => {
                const activo = talla === opcion;
                return (
                  <button
                    key={opcion}
                    type="button"
                    onClick={() => {
                      setTalla(opcion);
                    }}
                    aria-label={`Talla ${opcion}`}
                    aria-pressed={activo}
                    className={cn(
                      "flex h-10 items-center justify-center rounded-lg border text-xs font-medium transition-colors",
                      activo
                        ? "border-foreground bg-foreground text-background"
                        : "border-border hover:bg-muted",
                    )}
                  >
                    {opcion}
                  </button>
                );
              })}
            </div>
          </div>
          )}

          {mostrarTipo && (
          <div className="min-w-0 space-y-2">
            <Label>Tipo de prenda</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {tiposPrenda.map(({ nombre, icon: Icon }) => {
                const activo = tipo === nombre;
                return (
                  <button
                    key={nombre}
                    type="button"
                    onClick={() => {
                      setTipo(nombre);
                    }}
                    aria-label={`Tipo ${nombre}`}
                    aria-pressed={activo}
                    className={cn(
                      "flex h-10 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 text-[10px] leading-none font-medium whitespace-nowrap transition-colors",
                      activo
                        ? "border-foreground bg-foreground text-background"
                        : "border-border hover:bg-muted",
                    )}
                  >
                    <Icon size={13} />
                    {nombre}
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={precioId}>Precio</Label>
            {regalo && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                <Gift size={12} weight="Filled" />
                Gratis
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                S/
              </span>
              <Input
                id={precioId}
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={precio}
                onChange={(event) => {
                  setRegalo(false);
                  setPrecio(event.target.value);
                }}
                placeholder="320"
                className="h-10 pl-9"
                disabled={regalo}
                required
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => {
                if (regalo) {
                  setRegalo(false);
                  setPrecio("");
                } else {
                  setRegalo(true);
                  setPrecio("0");
                }
              }}
              aria-pressed={regalo}
              aria-label={regalo ? "Quitar regalo" : "Marcar como regalo"}
              title={regalo ? "Quitar regalo" : "Pedido de regalo"}
              className={cn(
                "size-10 shrink-0",
                regalo &&
                  "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400",
              )}
            >
              <Gift size={17} weight={regalo ? "Filled" : "Outline"} />
            </Button>
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span
              className="flex shrink-0 items-center text-muted-foreground"
              title="Historial"
            >
              <Clock size={12} aria-label="Historial" />
            </span>
            <Carousel
              opts={{ align: "start", dragFree: true }}
              className="min-w-0 flex-1"
            >
              <CarouselContent className="-ml-1.5 py-0.5">
                {historialPrecios.map((valor) => (
                  <CarouselItem
                    key={valor}
                    className="basis-auto pl-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setRegalo(false);
                        setPrecio(String(valor));
                      }}
                      className="rounded-full border border-border/70 bg-background px-2 py-0.5 text-[11px] whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {money.format(valor)}
                    </button>
                  </CarouselItem>
                ))}
              </CarouselContent>
            </Carousel>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!formularioValido || guardandoPedido}
        >
          {guardandoPedido ? "Guardando…" : "Registrar pedido"}
        </Button>
        </fieldset>
      </form>
    </Card>
  );

  return { formulario, ajustes, guardandoPedido, limpiarCliente: busqueda.limpiarSeleccion };
}
