"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { authFetch } from "@/lib/auth/auth-fetch";
import { useAuth } from "@/lib/auth/auth-context";
import { esRolAdministrador } from "@/lib/auth/roles";
import { toast } from "@/lib/toast";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  Check,
  Edit,
  MoreH,
  Refresh,
  Search,
  ShieldTick,
  Trash,
  UserAdd,
  UserBan,
  UserCheck,
  Users,
} from "reicon-react";

const panel =
  "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";

const PAGE_SIZE = 8;
const MOBILE_PAGE_SIZE = 5;

const ROLES_KIMENTS: Record<string, string> = {
  ADMINISTRADOR: "Administrador",
  SISTEMA: "Sistema",
  VENTAS: "Ventas",
  ALMACEN: "Almacén",
  VENTAS_ALMACEN: "Ventas y Almacén",
};

const ROLES_CREACION = [
  { value: "ADMINISTRADOR", label: "Administrador" },
  { value: "VENTAS", label: "Ventas" },
  { value: "ALMACEN", label: "Almacén" },
  { value: "VENTAS_ALMACEN", label: "Ventas y Almacén" },
];

const rolStyles: Record<string, string> = {
  Administrador: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  Sistema: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  Ventas: "bg-teal-500/10 text-teal-700 dark:text-teal-400",
  Almacén: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  "Ventas y Almacén": "bg-blue-500/10 text-blue-700 dark:text-blue-400",
};

const estadoStyles = {
  Activo: {
    pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  Inactivo: {
    pill: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400",
    dot: "bg-zinc-400",
  },
} as const;

type EstadoUsuario = keyof typeof estadoStyles;

type Usuario = {
  id: number;
  nombre: string;
  nombres: string;
  apellidos: string;
  email: string;
  rol: string;
  rolCodigo: string;
  estado: EstadoUsuario;
  telefono?: string;
  dni?: string;
  creadoISO?: string;
  sucursal?: string;
  idSucursal: number | null;
  idsSucursales: number[];
  idTurno: number | null;
  puedeAceptarPedidos: boolean;
  accesoCrm: boolean;
  accesoPos: boolean;
  accesoLiquidaciones: boolean;
};

type UsuarioApi = {
  idUsuario: number;
  nombre: string;
  apellido: string;
  dni: string | null;
  telefono: string | null;
  correo: string;
  rol: string;
  estado: string;
  fechaCreacion: string | null;
  idSucursal?: number | null;
  nombreSucursal: string | null;
  idsSucursales?: number[] | null;
  idTurno?: number | null;
  puedeAceptarPedidos?: boolean | null;
  accesoCrm?: boolean | null;
  accesoPos?: boolean | null;
  accesoLiquidaciones?: boolean | null;
};

type FormularioEdicion = {
  nombre: string;
  apellido: string;
  dni: string;
  telefono: string;
  correo: string;
  rol: string;
  estado: "ACTIVO" | "INACTIVO";
  idSucursal: string;
  accesoPos: boolean;
  accesoCrm: boolean;
  accesoLiquidaciones: boolean;
};

type SucursalOpcion = {
  idSucursal: number;
  nombre: string;
  tipo: string;
};

type FormularioUsuario = {
  nombre: string;
  apellido: string;
  dni: string;
  telefono: string;
  correo: string;
  password: string;
  rol: string;
  idSucursal: string;
  accesoPos: boolean;
  accesoCrm: boolean;
};

const formularioVacio: FormularioUsuario = {
  nombre: "",
  apellido: "",
  dni: "",
  telefono: "",
  correo: "",
  password: "",
  rol: "VENTAS",
  idSucursal: "",
  accesoPos: false,
  accesoCrm: false,
};

const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "set",
  "oct",
  "nov",
  "dic",
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatearFecha(iso?: string) {
  if (!iso) return "—";

  const [year, month, day] = iso.split("T")[0].split("-").map(Number);

  if (!year || !month || !day) return "—";

  return `${String(day).padStart(2, "0")} ${MESES[month - 1]} ${year}`;
}

function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("");
}

function rolStyle(rol: string) {
  return (
    rolStyles[rol] ??
    "bg-zinc-500/10 text-zinc-700 dark:bg-zinc-500/15 dark:text-zinc-300"
  );
}

function esAdminKiments(usuario: Pick<Usuario, "rolCodigo">) {
  return (
    usuario.rolCodigo === "ADMINISTRADOR" || usuario.rolCodigo === "SISTEMA"
  );
}

function tieneAccesoLiquidaciones(usuario: Usuario) {
  return esAdminKiments(usuario) || usuario.accesoLiquidaciones;
}

function mapearUsuario(item: UsuarioApi): Usuario {
  const rolCodigo = item.rol.toUpperCase();
  const nombreCompleto =
    `${item.nombre} ${item.apellido}`.trim() || item.correo;

  return {
    id: item.idUsuario,
    nombre: nombreCompleto,
    nombres: item.nombre ?? "",
    apellidos: item.apellido ?? "",
    email: item.correo,
    rol: ROLES_KIMENTS[rolCodigo] ?? item.rol,
    rolCodigo,
    estado: item.estado.toUpperCase() === "ACTIVO" ? "Activo" : "Inactivo",
    telefono: item.telefono ?? undefined,
    dni: item.dni ?? undefined,
    creadoISO: item.fechaCreacion
      ? item.fechaCreacion.slice(0, 10)
      : undefined,
    sucursal: item.nombreSucursal ?? undefined,
    idSucursal: item.idSucursal ?? null,
    idsSucursales: item.idsSucursales ?? [],
    idTurno: item.idTurno ?? null,
    puedeAceptarPedidos: item.puedeAceptarPedidos === true,
    accesoCrm: item.accesoCrm === true,
    accesoPos: item.accesoPos !== false,
    accesoLiquidaciones: item.accesoLiquidaciones === true,
  };
}

function CargandoUsuarios() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="divide-y sm:hidden">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex items-start gap-3 px-4 py-3.5"
          >
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-3 w-3/5" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        ))}
      </div>

      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Usuario</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Acceso a Liquidaciones</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="hidden md:table-cell">Sucursal</TableHead>
              <TableHead className="hidden lg:table-cell">Creado</TableHead>
              <TableHead className="w-10 pr-4">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 5 }).map((_, index) => (
              <TableRow key={index}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-36" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-28" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-16 rounded-full" />
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <Skeleton className="h-3.5 w-24" />
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <Skeleton className="h-3.5 w-20" />
                </TableCell>
                <TableCell className="w-10 pr-4">
                  <div className="flex justify-end">
                    <Skeleton className="size-8 rounded-lg" />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function ErrorUsuarios({
  mensaje,
  onReintentar,
}: {
  mensaje: string;
  onReintentar: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle size={18} />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-medium">
          No se pudieron cargar los usuarios
        </p>
        <p className="max-w-sm text-xs text-muted-foreground">{mensaje}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onReintentar}>
        <Refresh size={15} />
        Reintentar
      </Button>
    </div>
  );
}

export default function UsuariosPage() {
  const { user } = useAuth();
  const puedeGestionar = esRolAdministrador(user?.rol);

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("todos");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [visibles, setVisibles] = useState(MOBILE_PAGE_SIZE);
  const [actualizandoId, setActualizandoId] = useState<number | null>(null);

  const [nuevoAbierto, setNuevoAbierto] = useState(false);
  const [modoNuevo, setModoNuevo] = useState<"elegir" | "crear">("crear");
  const [busquedaKiments, setBusquedaKiments] = useState("");
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [guardandoAcceso, setGuardandoAcceso] = useState(false);
  const [formulario, setFormulario] =
    useState<FormularioUsuario>(formularioVacio);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [sucursales, setSucursales] = useState<SucursalOpcion[]>([]);
  const [cargandoSucursales, setCargandoSucursales] = useState(false);
  const [errorSucursales, setErrorSucursales] = useState<string | null>(null);

  const [editando, setEditando] = useState<Usuario | null>(null);
  const [formEdicion, setFormEdicion] = useState<FormularioEdicion | null>(
    null,
  );
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [eliminarTarget, setEliminarTarget] = useState<Usuario | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const solicitudRef = useRef(0);

  const consultarUsuarios = useCallback(async () => {
    const response = await authFetch("/api/kiments/usuarios", {
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as
      | { usuarios?: UsuarioApi[]; message?: string }
      | null;

    if (!response.ok) {
      throw new Error(data?.message ?? "No se pudieron cargar los usuarios.");
    }

    return (data?.usuarios ?? []).map(mapearUsuario);
  }, []);

  const cargarUsuarios = useCallback(
    async (notificarError = false) => {
      const solicitud = ++solicitudRef.current;
      setCargando(true);
      setError(null);

      try {
        const lista = await consultarUsuarios();

        if (solicitud !== solicitudRef.current) return;

        setUsuarios(lista);
      } catch (err) {
        if (solicitud !== solicitudRef.current) return;

        const mensaje =
          err instanceof Error
            ? err.message
            : "No se pudieron cargar los usuarios.";

        setError(mensaje);

        if (notificarError) {
          toast.error("No se pudieron cargar los usuarios", {
            description: mensaje,
          });
        }
      } finally {
        if (solicitud === solicitudRef.current) {
          setCargando(false);
        }
      }
    },
    [consultarUsuarios],
  );

  useEffect(() => {
    if (!puedeGestionar) return;

    let activo = true;
    const solicitud = ++solicitudRef.current;

    consultarUsuarios().then(
      (lista) => {
        if (!activo || solicitud !== solicitudRef.current) return;
        setUsuarios(lista);
        setCargando(false);
      },
      (err: unknown) => {
        if (!activo || solicitud !== solicitudRef.current) return;
        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar los usuarios.",
        );
        setCargando(false);
      },
    );

    return () => {
      activo = false;
      solicitudRef.current += 1;
    };
  }, [consultarUsuarios, puedeGestionar]);

  const cargarSucursales = useCallback(async () => {
    setCargandoSucursales(true);
    setErrorSucursales(null);

    try {
      const response = await authFetch("/api/kiments/sucursales", {
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as
        | { sucursales?: SucursalOpcion[]; message?: string }
        | null;

      if (!response.ok) {
        throw new Error(
          data?.message ?? "No se pudieron cargar las sucursales.",
        );
      }

      setSucursales(data?.sucursales ?? []);
    } catch (err) {
      setErrorSucursales(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las sucursales.",
      );
    } finally {
      setCargandoSucursales(false);
    }
  }, []);

  const cargandoInicial =
    puedeGestionar && cargando && usuarios.length === 0;

  const usuariosConAcceso = usuarios.filter(tieneAccesoLiquidaciones);
  const activos = usuariosConAcceso.filter(
    (usuario) => usuario.estado === "Activo",
  ).length;
  const inactivos = usuariosConAcceso.length - activos;
  const administradores = usuariosConAcceso.filter(esAdminKiments).length;
  const conPermiso = usuariosConAcceso.filter(
    (usuario) => !esAdminKiments(usuario) && usuario.accesoLiquidaciones,
  ).length;

  const valorResumen = (valor: number) =>
    cargandoInicial ? "…" : valor.toString();

  const resumen = [
    {
      label: "Con acceso",
      value: valorResumen(usuariosConAcceso.length),
      icon: <Users size={16} />,
    },
    {
      label: "Activos",
      value: valorResumen(activos),
      icon: <UserCheck size={16} />,
    },
    {
      label: "Administradores",
      value: valorResumen(administradores),
      icon: <ShieldTick size={16} />,
    },
    {
      label: "Con permiso",
      value: valorResumen(conPermiso),
      icon: <UserBan size={16} />,
    },
  ];

  const tabs = [
    { id: "todos", label: "Todos", count: usuariosConAcceso.length },
    { id: "activos", label: "Activos", count: activos },
    { id: "inactivos", label: "Inactivos", count: inactivos },
    {
      id: "admins",
      label: "Administradores",
      count: administradores,
    },
    {
      id: "permiso",
      label: "Con permiso",
      count: conPermiso,
    },
  ];

  const filtrados = usuariosConAcceso
    .filter((usuario) => {
      if (tab === "activos") return usuario.estado === "Activo";
      if (tab === "inactivos") return usuario.estado === "Inactivo";
      if (tab === "admins") return esAdminKiments(usuario);
      if (tab === "permiso") {
        return !esAdminKiments(usuario) && usuario.accesoLiquidaciones;
      }
      return true;
    })
    .filter((usuario) => {
      const texto =
        `${usuario.nombre} ${usuario.email} ${usuario.rol} ${usuario.telefono ?? ""} ${usuario.dni ?? ""} ${usuario.sucursal ?? ""}`.toLowerCase();
      return texto.includes(query.trim().toLowerCase());
    })
    .sort((a, b) => (b.creadoISO ?? "").localeCompare(a.creadoISO ?? ""));

  const candidatosKiments = usuarios
    .filter(
      (usuario) =>
        !esAdminKiments(usuario) &&
        !usuario.accesoLiquidaciones &&
        usuario.estado === "Activo",
    )
    .filter((usuario) => {
      const texto =
        `${usuario.nombre} ${usuario.email} ${usuario.rol} ${usuario.sucursal ?? ""}`.toLowerCase();
      return texto.includes(busquedaKiments.trim().toLowerCase());
    });

  const sucursalesDisponibles = sucursales.filter((sucursal) =>
    formulario.rol === "VENTAS" ? sucursal.tipo === "VENTA" : true,
  );

  const sucursalesEdicion = sucursales.filter((sucursal) =>
    formEdicion?.rol === "VENTAS" ? sucursal.tipo === "VENTA" : true,
  );

  const pageCount = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * PAGE_SIZE;
  const desktopRows = filtrados.slice(start, start + PAGE_SIZE);
  const mobileRows = filtrados.slice(0, visibles);
  const hasMoreMobile = visibles < filtrados.length;
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const elemento = sentinelRef.current;

    if (!elemento || !hasMoreMobile) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibles((prev) =>
            Math.min(prev + MOBILE_PAGE_SIZE, filtrados.length),
          );
        }
      },
      { rootMargin: "0px" },
    );

    observer.observe(elemento);
    return () => observer.disconnect();
  }, [hasMoreMobile, filtrados.length, visibles]);

  function resetView() {
    setPage(0);
    setVisibles(MOBILE_PAGE_SIZE);
  }

  function cambiarTab(id: string) {
    setTab(id);
    resetView();
  }

  function cambiarQuery(valor: string) {
    setQuery(valor);
    resetView();
  }

  function recargar() {
    void cargarUsuarios(true);
  }

  function abrirNuevo() {
    setModoNuevo("crear");
    setBusquedaKiments("");
    setSeleccionados([]);
    setFormulario(formularioVacio);
    setErrorFormulario(null);
    setNuevoAbierto(true);
    void cargarUsuarios();
    if (sucursales.length === 0) {
      void cargarSucursales();
    }
  }

  function cerrarNuevo() {
    if (guardandoAcceso || creando) return;
    setNuevoAbierto(false);
    setSeleccionados([]);
    setErrorFormulario(null);
  }

  function alternarSeleccion(id: number) {
    setSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function darAccesoSeleccionados() {
    if (seleccionados.length === 0 || guardandoAcceso) return;

    setGuardandoAcceso(true);

    try {
      await Promise.all(
        seleccionados.map(async (id) => {
          const response = await authFetch(
            `/api/kiments/usuarios/${id}/acceso-liquidaciones`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ acceso: true }),
            },
          );
          const data = (await response.json().catch(() => null)) as {
            message?: string;
          } | null;

          if (!response.ok) {
            throw new Error(
              data?.message ?? "No se pudo dar acceso a Liquidaciones.",
            );
          }
        }),
      );

      const lista = await consultarUsuarios();
      setUsuarios(lista);
      toast.success(
        seleccionados.length === 1
          ? "Acceso a Liquidaciones activado"
          : `Acceso activado para ${seleccionados.length} usuarios`,
        {
          description:
            "Ya pueden iniciar sesión en Liquidaciones con su cuenta de Kiments.",
        },
      );
      setSeleccionados([]);
      setNuevoAbierto(false);
    } catch (err) {
      toast.error("No se pudo dar acceso", {
        description:
          err instanceof Error ? err.message : "Intenta nuevamente.",
      });
      void cargarUsuarios();
    } finally {
      setGuardandoAcceso(false);
    }
  }

  async function cambiarAcceso(usuario: Usuario, acceso: boolean) {
    if (actualizandoId !== null) return;

    setActualizandoId(usuario.id);

    try {
      const response = await authFetch(
        `/api/kiments/usuarios/${usuario.id}/acceso-liquidaciones`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ acceso }),
        },
      );
      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!response.ok) {
        throw new Error(
          data?.message ?? "No se pudo actualizar el acceso a Liquidaciones.",
        );
      }

      await cargarUsuarios();
      toast.success(
        acceso
          ? "Acceso a Liquidaciones activado"
          : "Acceso a Liquidaciones quitado",
        { description: usuario.email },
      );
    } catch (err) {
      toast.error("No se pudo actualizar el acceso", {
        description:
          err instanceof Error ? err.message : "Intenta nuevamente.",
      });
    } finally {
      setActualizandoId(null);
    }
  }

  async function crearUsuario(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creando) return;

    const nombre = formulario.nombre.trim();
    const apellido = formulario.apellido.trim();
    const dni = formulario.dni.trim();
    const telefono = formulario.telefono.trim();
    const correo = formulario.correo.trim().toLowerCase();
    const password = formulario.password;
    const esAdmin = formulario.rol === "ADMINISTRADOR";

    let mensajeValidacion: string | null = null;

    if (nombre.length < 2 || apellido.length < 2) {
      mensajeValidacion = "Ingresa nombre y apellido válidos.";
    } else if (!/^\d{8}$/.test(dni)) {
      mensajeValidacion = "El DNI debe tener exactamente 8 dígitos.";
    } else if (!/^\d{9}$/.test(telefono)) {
      mensajeValidacion = "El teléfono debe tener exactamente 9 dígitos.";
    } else if (!EMAIL_REGEX.test(correo)) {
      mensajeValidacion = "Ingresa un correo válido.";
    } else if (password.length < 8) {
      mensajeValidacion = "La contraseña debe tener al menos 8 caracteres.";
    } else if (!esAdmin && !formulario.idSucursal) {
      mensajeValidacion = "Selecciona una sucursal para el usuario.";
    }

    if (mensajeValidacion) {
      setErrorFormulario(mensajeValidacion);
      return;
    }

    setErrorFormulario(null);
    setCreando(true);

    try {
      const response = await authFetch("/api/kiments/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre,
          apellido,
          dni,
          telefono,
          email: correo,
          password,
          rol: formulario.rol,
          idSucursal: esAdmin ? null : Number(formulario.idSucursal),
          accesoCrm: !esAdmin && formulario.accesoCrm,
          accesoPos: esAdmin ? true : formulario.accesoPos,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!response.ok) {
        throw new Error(data?.message ?? "No se pudo crear el usuario.");
      }

      const lista = await consultarUsuarios();
      setUsuarios(lista);
      toast.success("Usuario creado", {
        description: `${nombre} ${apellido} · ${correo}`,
      });
      setNuevoAbierto(false);
      setFormulario(formularioVacio);
      setTab("todos");
      setQuery("");
      resetView();
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : "No se pudo crear el usuario.";
      setErrorFormulario(mensaje);
      toast.error("No se pudo crear el usuario", { description: mensaje });
    } finally {
      setCreando(false);
    }
  }

  function abrirEditar(usuario: Usuario) {
    setEditando(usuario);
    setErrorEdicion(null);
    setFormEdicion({
      nombre: usuario.nombres,
      apellido: usuario.apellidos,
      dni: usuario.dni ?? "",
      telefono: usuario.telefono ?? "",
      correo: usuario.email,
      rol: usuario.rolCodigo,
      estado: usuario.estado === "Activo" ? "ACTIVO" : "INACTIVO",
      idSucursal: usuario.idSucursal ? String(usuario.idSucursal) : "",
      accesoPos: usuario.accesoPos,
      accesoCrm: usuario.accesoCrm,
      accesoLiquidaciones: usuario.accesoLiquidaciones,
    });
    if (sucursales.length === 0) {
      void cargarSucursales();
    }
  }

  function cerrarEdicion() {
    if (guardandoEdicion) return;
    setEditando(null);
    setFormEdicion(null);
    setErrorEdicion(null);
  }

  async function guardarEdicion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editando || !formEdicion || guardandoEdicion) return;

    const nombre = formEdicion.nombre.trim();
    const apellido = formEdicion.apellido.trim();
    const dni = formEdicion.dni.trim();
    const telefono = formEdicion.telefono.trim();
    const correo = formEdicion.correo.trim().toLowerCase();
    const esAdmin = formEdicion.rol === "ADMINISTRADOR";

    let mensajeValidacion: string | null = null;

    if (nombre.length < 2 || apellido.length < 2) {
      mensajeValidacion = "Ingresa nombre y apellido válidos.";
    } else if (!/^\d{8}$/.test(dni)) {
      mensajeValidacion = "El DNI debe tener exactamente 8 dígitos.";
    } else if (!/^\d{9}$/.test(telefono)) {
      mensajeValidacion = "El teléfono debe tener exactamente 9 dígitos.";
    } else if (!EMAIL_REGEX.test(correo)) {
      mensajeValidacion = "Ingresa un correo válido.";
    } else if (!esAdmin && !formEdicion.idSucursal) {
      mensajeValidacion = "Selecciona una sucursal para el usuario.";
    }

    if (mensajeValidacion) {
      setErrorEdicion(mensajeValidacion);
      return;
    }

    setErrorEdicion(null);
    setGuardandoEdicion(true);

    try {
      const idSucursal = esAdmin ? null : Number(formEdicion.idSucursal);
      const response = await authFetch(
        `/api/kiments/usuarios/${editando.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre,
            apellido,
            dni,
            telefono,
            email: correo,
            rol: formEdicion.rol,
            estado: formEdicion.estado,
            idSucursal,
            idsSucursales: esAdmin
              ? []
              : editando.idsSucursales.filter((id) => id !== idSucursal),
            idTurno: editando.idTurno,
            puedeAceptarPedidos: editando.puedeAceptarPedidos,
            accesoCrm: esAdmin ? false : formEdicion.accesoCrm,
            accesoPos: esAdmin ? true : formEdicion.accesoPos,
            accesoLiquidaciones: esAdmin
              ? false
              : formEdicion.accesoLiquidaciones,
          }),
        },
      );
      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!response.ok) {
        throw new Error(data?.message ?? "No se pudo actualizar el usuario.");
      }

      const lista = await consultarUsuarios();
      setUsuarios(lista);
      toast.success("Usuario actualizado", {
        description: `${nombre} ${apellido} · ${correo}`,
      });
      setEditando(null);
      setFormEdicion(null);
      setErrorEdicion(null);
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el usuario.";
      setErrorEdicion(mensaje);
      toast.error("No se pudo actualizar el usuario", {
        description: mensaje,
      });
    } finally {
      setGuardandoEdicion(false);
    }
  }

  async function eliminarUsuario() {
    if (!eliminarTarget || eliminando) return;

    setEliminando(true);

    try {
      const response = await authFetch(
        `/api/kiments/usuarios/${eliminarTarget.id}`,
        { method: "DELETE" },
      );
      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!response.ok) {
        throw new Error(data?.message ?? "No se pudo eliminar el usuario.");
      }

      const lista = await consultarUsuarios();
      setUsuarios(lista);
      toast.success("Usuario eliminado", {
        description: `${eliminarTarget.nombre} · ${eliminarTarget.email}`,
      });
      setEliminarTarget(null);
    } catch (err) {
      toast.error("No se pudo eliminar el usuario", {
        description:
          err instanceof Error ? err.message : "Intenta nuevamente.",
      });
    } finally {
      setEliminando(false);
    }
  }

  if (!puedeGestionar) {
    return (
      <div className="w-full space-y-6 p-4 sm:p-6">
        <Card className={cn(panel, "gap-0 py-0")}>
          <div className="flex items-start gap-3 px-4 py-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <ShieldTick size={17} />
            </span>
            <div>
              <p className="text-sm font-semibold">
                Gestión de usuarios restringida
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Solo los administradores de Kiments pueden ver y gestionar el
                acceso de usuarios a Liquidaciones.
              </p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 p-4 sm:p-6">
      <Card className={cn(panel, "gap-0 py-0")}>
        <div className="grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-2 px-4 py-3 text-sm font-medium">
            <Users size={16} />
            Usuarios con acceso
          </div>
          {resumen.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-2 px-4 py-3"
            >
              <div>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-lg font-semibold tracking-tight">
                  {item.value}
                </p>
              </div>
              <span className="mt-0.5 text-muted-foreground">{item.icon}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="w-full">
        <div className="sticky top-14 z-10 flex flex-col gap-2 bg-background px-3 py-3 sm:static sm:flex-row sm:items-center sm:px-2 sm:py-2">
          <div className="order-2 flex items-center gap-1 overflow-x-auto sm:order-1">
            {tabs.map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                onClick={() => cambiarTab(item.id)}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3 text-[13px] text-muted-foreground",
                  tab === item.id &&
                    "bg-zinc-200/80 text-zinc-900 hover:bg-zinc-200/80 dark:bg-white/10 dark:text-white",
                )}
              >
                {item.label}
                <span className="ml-1.5 text-[11px] opacity-60">
                  {item.count}
                </span>
              </Button>
            ))}
          </div>

          <div className="order-1 flex w-full items-center gap-2 sm:order-2 sm:ml-auto sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground sm:left-2.5 sm:size-[15px]"
              />
              <Input
                value={query}
                onChange={(event) => cambiarQuery(event.target.value)}
                placeholder="Buscar usuarios"
                aria-label="Buscar usuario"
                className="h-10 rounded-full border-transparent bg-muted/70 pl-10 sm:h-8 sm:rounded-md sm:border-input sm:bg-transparent sm:pl-8"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={recargar}
              disabled={cargando}
              aria-label="Recargar usuarios"
              className="h-10 w-10 shrink-0 rounded-full p-0 sm:h-8 sm:w-auto sm:rounded-md sm:px-3"
            >
              <Refresh
                size={15}
                className={cn(cargando && "animate-spin")}
                data-icon="inline-start"
              />
              <span className="hidden sm:inline">Recargar</span>
            </Button>
            <Button
              size="sm"
              onClick={abrirNuevo}
              aria-label="Nuevo usuario"
              className="h-10 w-10 shrink-0 rounded-full p-0 sm:h-8 sm:w-auto sm:rounded-md sm:px-3"
            >
              <UserAdd size={16} data-icon="inline-start" />
              <span className="hidden sm:inline">Nuevo usuario</span>
            </Button>
          </div>
        </div>

        {error && usuarios.length > 0 && (
          <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive sm:mx-2">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <p className="min-w-0 flex-1">
              No se pudo actualizar la lista: {error}
            </p>
            <button
              type="button"
              onClick={recargar}
              className="shrink-0 font-medium underline underline-offset-2"
            >
              Reintentar
            </button>
          </div>
        )}

        <CardContent className="px-0">
          {cargandoInicial ? (
            <CargandoUsuarios />
          ) : error && usuarios.length === 0 ? (
            <ErrorUsuarios mensaje={error} onReintentar={recargar} />
          ) : (
            <>
              <div className="divide-y sm:hidden">
                {mobileRows.map((usuario) => {
                  const estado = estadoStyles[usuario.estado];
                  const esAdmin = esAdminKiments(usuario);

                  return (
                    <div
                      key={usuario.id}
                      className="flex items-start gap-3 px-4 py-3.5"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white dark:bg-zinc-700">
                        {iniciales(usuario.nombre)}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold">
                            {usuario.nombre}
                          </p>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
                              estado.pill,
                            )}
                          >
                            {usuario.estado}
                          </span>
                        </div>

                        <p className="truncate text-[13px] text-muted-foreground">
                          {usuario.email}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-medium",
                              rolStyle(usuario.rol),
                            )}
                          >
                            {usuario.rol}
                          </span>
                          {usuario.sucursal && (
                            <span className="text-[11px] text-muted-foreground">
                              Sucursal: {usuario.sucursal}
                            </span>
                          )}
                        </div>

                        {esAdmin ? (
                          <p className="mt-2 text-[11px] text-muted-foreground">
                            Acceso a Liquidaciones por rol de administrador
                          </p>
                        ) : (
                          <div className="mt-2 flex items-center justify-between gap-2 py-1">
                            <span className="text-[11px] text-muted-foreground">
                              Acceso a Liquidaciones
                            </span>
                            <Switch
                              checked={usuario.accesoLiquidaciones}
                              disabled={actualizandoId === usuario.id}
                              onCheckedChange={(checked) =>
                                void cambiarAcceso(usuario, checked)
                              }
                              aria-label={`Acceso a Liquidaciones de ${usuario.nombre}`}
                            />
                          </div>
                        )}

                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Creado {formatearFecha(usuario.creadoISO)}
                        </p>

                        <div className="mt-3 flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => abrirEditar(usuario)}
                            aria-label={`Editar a ${usuario.nombre}`}
                            className="h-8 flex-1"
                          >
                            <Edit size={14} />
                            Editar
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setEliminarTarget(usuario)}
                            aria-label={`Eliminar a ${usuario.nombre}`}
                            className="h-8 flex-1 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                          >
                            <Trash size={14} />
                            Eliminar
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {mobileRows.length === 0 && (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {usuariosConAcceso.length === 0
                      ? "Aún no hay usuarios con acceso a Liquidaciones."
                      : "No se encontraron usuarios con esos filtros."}
                  </p>
                )}
              </div>

              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Usuario</TableHead>
                      <TableHead>Rol</TableHead>
                      <TableHead>Acceso a Liquidaciones</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="hidden md:table-cell">
                        Sucursal
                      </TableHead>
                      <TableHead className="hidden lg:table-cell">
                        Creado
                      </TableHead>
                      <TableHead className="w-10 pr-4">
                        <span className="sr-only">Acciones</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {desktopRows.map((usuario) => {
                      const estado = estadoStyles[usuario.estado];
                      const esAdmin = esAdminKiments(usuario);

                      return (
                        <TableRow key={usuario.id}>
                          <TableCell className="pl-4">
                            <div className="flex items-center gap-3">
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white dark:bg-zinc-700">
                                {iniciales(usuario.nombre)}
                              </span>
                              <div className="min-w-0">
                                <p className="font-medium">
                                  <span className="block truncate">
                                    {usuario.nombre}
                                  </span>
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {usuario.email}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                                rolStyle(usuario.rol),
                              )}
                            >
                              {usuario.rol}
                            </span>
                          </TableCell>
                          <TableCell>
                            {esAdmin ? (
                              <span className="text-xs text-muted-foreground">
                                Por rol de administrador
                              </span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={usuario.accesoLiquidaciones}
                                  disabled={actualizandoId === usuario.id}
                                  onCheckedChange={(checked) =>
                                    void cambiarAcceso(usuario, checked)
                                  }
                                  aria-label={`Acceso a Liquidaciones de ${usuario.nombre}`}
                                />
                                <span className="text-xs text-muted-foreground">
                                  {usuario.accesoLiquidaciones
                                    ? "Habilitado"
                                    : "Sin acceso"}
                                </span>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                                estado.pill,
                              )}
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  estado.dot,
                                )}
                              />
                              {usuario.estado}
                            </span>
                          </TableCell>
                          <TableCell className="hidden text-muted-foreground md:table-cell">
                            {usuario.sucursal ?? "—"}
                          </TableCell>
                          <TableCell className="hidden text-muted-foreground lg:table-cell">
                            {formatearFecha(usuario.creadoISO)}
                          </TableCell>
                          <TableCell className="w-10 pr-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Acciones para ${usuario.nombre}`}
                                >
                                  <MoreH size={16} weight="Filled" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuLabel>
                                  {usuario.nombre}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onSelect={() => abrirEditar(usuario)}
                                >
                                  <Edit size={16} />
                                  Editar usuario
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onSelect={() => setEliminarTarget(usuario)}
                                >
                                  <Trash size={16} />
                                  Eliminar usuario
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}

                    {desktopRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          {usuariosConAcceso.length === 0
                            ? "Aún no hay usuarios con acceso a Liquidaciones."
                            : "No se encontraron usuarios con esos filtros."}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              <div
                ref={sentinelRef}
                className="h-px w-full"
                aria-hidden="true"
              />
            </>
          )}
        </CardContent>

        {!cargandoInicial &&
          !(error && usuarios.length === 0) &&
          (pageCount > 1 || hasMoreMobile) && (
            <CardFooter
              className={cn(
                "flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
                pageCount > 1 ? "border-t" : "border-t-0 sm:hidden",
              )}
            >
              {pageCount > 1 && (
                <p className="text-xs text-muted-foreground">
                  <span className="sm:hidden">
                    Mostrando {mobileRows.length} de {filtrados.length}
                  </span>
                  <span className="hidden sm:inline">
                    Mostrando {filtrados.length === 0 ? 0 : start + 1}–
                    {Math.min(start + PAGE_SIZE, filtrados.length)} de{" "}
                    {filtrados.length}
                  </span>
                </p>
              )}

              {hasMoreMobile && (
                <div className="flex items-center gap-2 sm:hidden">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setVisibles((value) =>
                        Math.min(value + MOBILE_PAGE_SIZE, filtrados.length),
                      )
                    }
                  >
                    Cargar más
                  </Button>
                </div>
              )}

              {pageCount > 1 && (
                <div className="hidden items-center gap-2 sm:flex">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((value) => Math.max(0, value - 1))
                    }
                    disabled={currentPage === 0}
                  >
                    Anterior
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {currentPage + 1} / {pageCount}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPage((value) => Math.min(pageCount - 1, value + 1))
                    }
                    disabled={currentPage >= pageCount - 1}
                  >
                    Siguiente
                  </Button>
                </div>
              )}
            </CardFooter>
          )}
      </div>

      <Dialog
        open={nuevoAbierto}
        onOpenChange={(open) => {
          if (!open) cerrarNuevo();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nuevo usuario</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setModoNuevo("crear")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                modoNuevo === "crear"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Crear usuario
            </button>
            <button
              type="button"
              onClick={() => setModoNuevo("elegir")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                modoNuevo === "elegir"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Elegir de Kiments
            </button>
          </div>

          {modoNuevo === "elegir" ? (
            <div className="space-y-3 py-1">
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={busquedaKiments}
                  onChange={(event) =>
                    setBusquedaKiments(event.target.value)
                  }
                  placeholder="Buscar por nombre, correo o rol"
                  aria-label="Buscar usuario de Kiments"
                  className="h-9 pl-9"
                />
              </div>

              <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                {cargando && usuarios.length === 0 ? (
                  <div aria-busy="true" className="space-y-1">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-3 px-3 py-2.5"
                      >
                        <Skeleton className="size-4 shrink-0 rounded" />
                        <Skeleton className="size-8 shrink-0 rounded-full" />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-1/2" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                        <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
                      </div>
                    ))}
                  </div>
                ) : candidatosKiments.length === 0 ? (
                  <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                    {usuarios.length === 0
                      ? "No se pudieron cargar los usuarios de Kiments."
                      : "No hay usuarios de Kiments disponibles para dar acceso."}
                  </p>
                ) : (
                  candidatosKiments.map((usuario) => {
                    const activo = seleccionados.includes(usuario.id);

                    return (
                      <button
                        key={usuario.id}
                        type="button"
                        onClick={() => alternarSeleccion(usuario.id)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                          activo ? "bg-primary/10" : "hover:bg-muted/60",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded",
                            activo
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted",
                          )}
                        >
                          {activo && <Check size={11} />}
                        </span>
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-semibold text-white dark:bg-zinc-700">
                          {iniciales(usuario.nombre)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {usuario.nombre}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {usuario.email}
                            {usuario.sucursal
                              ? ` · ${usuario.sucursal}`
                              : ""}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
                            rolStyle(usuario.rol),
                          )}
                        >
                          {usuario.rol}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={cerrarNuevo}
                  disabled={guardandoAcceso}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={() => void darAccesoSeleccionados()}
                  disabled={seleccionados.length === 0 || guardandoAcceso}
                >
                  {guardandoAcceso
                    ? "Activando…"
                    : seleccionados.length > 1
                      ? `Dar acceso (${seleccionados.length})`
                      : "Dar acceso"}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={crearUsuario} className="space-y-3 py-1">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="nuevo-nombre">Nombre</Label>
                  <Input
                    id="nuevo-nombre"
                    value={formulario.nombre}
                    onChange={(event) =>
                      setFormulario((prev) => ({
                        ...prev,
                        nombre: event.target.value,
                      }))
                    }
                    placeholder="Ej. María Fernanda"
                    autoComplete="off"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="nuevo-apellido">Apellido</Label>
                  <Input
                    id="nuevo-apellido"
                    value={formulario.apellido}
                    onChange={(event) =>
                      setFormulario((prev) => ({
                        ...prev,
                        apellido: event.target.value,
                      }))
                    }
                    placeholder="Ej. Ríos"
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="nuevo-dni">DNI</Label>
                  <Input
                    id="nuevo-dni"
                    value={formulario.dni}
                    onChange={(event) =>
                      setFormulario((prev) => ({
                        ...prev,
                        dni: event.target.value
                          .replace(/\D/g, "")
                          .slice(0, 8),
                      }))
                    }
                    placeholder="12345678"
                    inputMode="numeric"
                    maxLength={8}
                    autoComplete="off"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="nuevo-telefono">Teléfono</Label>
                  <Input
                    id="nuevo-telefono"
                    value={formulario.telefono}
                    onChange={(event) =>
                      setFormulario((prev) => ({
                        ...prev,
                        telefono: event.target.value
                          .replace(/\D/g, "")
                          .slice(0, 9),
                      }))
                    }
                    placeholder="987654321"
                    inputMode="numeric"
                    maxLength={9}
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="nuevo-correo">Correo electrónico</Label>
                <Input
                  id="nuevo-correo"
                  type="email"
                  value={formulario.correo}
                  onChange={(event) =>
                    setFormulario((prev) => ({
                      ...prev,
                      correo: event.target.value,
                    }))
                  }
                  placeholder="usuario@kiments.com.pe"
                  autoComplete="off"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="nuevo-password">Contraseña</Label>
                <Input
                  id="nuevo-password"
                  type="password"
                  value={formulario.password}
                  onChange={(event) =>
                    setFormulario((prev) => ({
                      ...prev,
                      password: event.target.value,
                    }))
                  }
                  placeholder="Mínimo 8 caracteres"
                  autoComplete="new-password"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="nuevo-rol">Rol en Kiments</Label>
                  <Select
                    value={formulario.rol}
                    onValueChange={(value) =>
                      setFormulario((prev) => ({
                        ...prev,
                        rol: value,
                        idSucursal: "",
                      }))
                    }
                  >
                    <SelectTrigger id="nuevo-rol" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES_CREACION.map((rol) => (
                        <SelectItem key={rol.value} value={rol.value}>
                          {rol.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {formulario.rol !== "ADMINISTRADOR" && (
                  <div className="grid gap-2">
                    <Label htmlFor="nuevo-sucursal">Sucursal</Label>
                    {cargandoSucursales ? (
                      <Skeleton
                        aria-busy="true"
                        className="h-9 w-full rounded-md"
                      />
                    ) : errorSucursales ? (
                      <p className="text-xs text-destructive">
                        {errorSucursales}
                      </p>
                    ) : (
                      <Select
                        value={formulario.idSucursal}
                        onValueChange={(value) =>
                          setFormulario((prev) => ({
                            ...prev,
                            idSucursal: value,
                          }))
                        }
                      >
                        <SelectTrigger id="nuevo-sucursal" className="w-full">
                          <SelectValue placeholder="Selecciona una sucursal" />
                        </SelectTrigger>
                        <SelectContent>
                          {sucursalesDisponibles.map((sucursal) => (
                            <SelectItem
                              key={sucursal.idSucursal}
                              value={String(sucursal.idSucursal)}
                            >
                              {sucursal.nombre}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                )}
              </div>

              <Accordion type="single" collapsible>
                <AccordionItem
                  value="ajustes-avanzados"
                  className="border-b-0"
                >
                  <AccordionTrigger className="py-1 text-sm font-medium hover:no-underline">
                    Ajustes avanzados
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2 pt-1 pb-2">
                <div className="flex items-center justify-between gap-3 py-1">
                  <div>
                    <Label
                      htmlFor="nuevo-acceso-pos"
                      className="text-sm font-medium"
                    >
                      Acceso a POS
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {formulario.rol === "ADMINISTRADOR"
                        ? "El administrador tiene acceso completo automático."
                        : "Si lo desactivas, solo podrá entrar a Liquidaciones."}
                    </p>
                  </div>
                  <Switch
                    id="nuevo-acceso-pos"
                    checked={
                      formulario.rol === "ADMINISTRADOR" ||
                      formulario.accesoPos
                    }
                    disabled={formulario.rol === "ADMINISTRADOR"}
                    onCheckedChange={(checked) =>
                      setFormulario((prev) => ({
                        ...prev,
                        accesoPos: checked,
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between gap-3 py-1">
                  <div>
                    <Label
                      htmlFor="nuevo-acceso-crm"
                      className="text-sm font-medium"
                    >
                      Acceso a CRM
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {formulario.rol === "ADMINISTRADOR"
                        ? "El administrador tiene acceso completo automático."
                        : "Permite entrar al CRM de Kiments."}
                    </p>
                  </div>
                  <Switch
                    id="nuevo-acceso-crm"
                    checked={
                      formulario.rol === "ADMINISTRADOR" ||
                      formulario.accesoCrm
                    }
                    disabled={formulario.rol === "ADMINISTRADOR"}
                    onCheckedChange={(checked) =>
                      setFormulario((prev) => ({
                        ...prev,
                        accesoCrm: checked,
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between gap-3 py-1">
                  <div>
                    <p className="text-sm font-medium">
                      Acceso a Liquidaciones
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formulario.rol === "ADMINISTRADOR"
                        ? "El administrador tiene acceso automático."
                        : "Se habilita automáticamente al crear el usuario aquí."}
                    </p>
                  </div>
                  <Switch
                    checked
                    disabled
                    aria-label="Acceso a Liquidaciones habilitado"
                  />
                </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>

              {errorFormulario && (
                <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {errorFormulario}
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={cerrarNuevo}
                  disabled={creando}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={creando}>
                  {creando ? "Creando…" : "Crear usuario"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={editando !== null}
        onOpenChange={(open) => {
          if (!open) cerrarEdicion();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar usuario</DialogTitle>
          </DialogHeader>

          {editando && formEdicion && (
            <form onSubmit={guardarEdicion} className="space-y-3 py-1">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="editar-nombre">Nombre</Label>
                  <Input
                    id="editar-nombre"
                    value={formEdicion.nombre}
                    onChange={(event) =>
                      setFormEdicion((prev) =>
                        prev
                          ? { ...prev, nombre: event.target.value }
                          : prev,
                      )
                    }
                    placeholder="Ej. María Fernanda"
                    autoComplete="off"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="editar-apellido">Apellido</Label>
                  <Input
                    id="editar-apellido"
                    value={formEdicion.apellido}
                    onChange={(event) =>
                      setFormEdicion((prev) =>
                        prev
                          ? { ...prev, apellido: event.target.value }
                          : prev,
                      )
                    }
                    placeholder="Ej. Ríos"
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="editar-dni">DNI</Label>
                  <Input
                    id="editar-dni"
                    value={formEdicion.dni}
                    onChange={(event) =>
                      setFormEdicion((prev) =>
                        prev
                          ? {
                              ...prev,
                              dni: event.target.value
                                .replace(/\D/g, "")
                                .slice(0, 8),
                            }
                          : prev,
                      )
                    }
                    placeholder="12345678"
                    inputMode="numeric"
                    maxLength={8}
                    autoComplete="off"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="editar-telefono">Teléfono</Label>
                  <Input
                    id="editar-telefono"
                    value={formEdicion.telefono}
                    onChange={(event) =>
                      setFormEdicion((prev) =>
                        prev
                          ? {
                              ...prev,
                              telefono: event.target.value
                                .replace(/\D/g, "")
                                .slice(0, 9),
                            }
                          : prev,
                      )
                    }
                    placeholder="987654321"
                    inputMode="numeric"
                    maxLength={9}
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="editar-correo">Correo electrónico</Label>
                <Input
                  id="editar-correo"
                  type="email"
                  value={formEdicion.correo}
                  onChange={(event) =>
                    setFormEdicion((prev) =>
                      prev ? { ...prev, correo: event.target.value } : prev,
                    )
                  }
                  placeholder="usuario@kiments.com.pe"
                  autoComplete="off"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="editar-rol">Rol en Kiments</Label>
                  <Select
                    value={formEdicion.rol}
                    onValueChange={(value) =>
                      setFormEdicion((prev) =>
                        prev
                          ? {
                              ...prev,
                              rol: value,
                              idSucursal:
                                value === "ADMINISTRADOR"
                                  ? ""
                                  : prev.idSucursal,
                            }
                          : prev,
                      )
                    }
                  >
                    <SelectTrigger id="editar-rol" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES_CREACION.map((rol) => (
                        <SelectItem key={rol.value} value={rol.value}>
                          {rol.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {formEdicion.rol !== "ADMINISTRADOR" && (
                  <div className="grid gap-2">
                    <Label htmlFor="editar-sucursal">Sucursal</Label>
                    {cargandoSucursales ? (
                      <Skeleton
                        aria-busy="true"
                        className="h-9 w-full rounded-md"
                      />
                    ) : errorSucursales ? (
                      <p className="text-xs text-destructive">
                        {errorSucursales}
                      </p>
                    ) : (
                      <Select
                        value={formEdicion.idSucursal}
                        onValueChange={(value) =>
                          setFormEdicion((prev) =>
                            prev ? { ...prev, idSucursal: value } : prev,
                          )
                        }
                      >
                        <SelectTrigger
                          id="editar-sucursal"
                          className="w-full"
                        >
                          <SelectValue placeholder="Selecciona una sucursal" />
                        </SelectTrigger>
                        <SelectContent>
                          {sucursalesEdicion.map((sucursal) => (
                            <SelectItem
                              key={sucursal.idSucursal}
                              value={String(sucursal.idSucursal)}
                            >
                              {sucursal.nombre}
                            </SelectItem>
                          ))}
                          {formEdicion.idSucursal &&
                            !sucursalesEdicion.some(
                              (sucursal) =>
                                String(sucursal.idSucursal) ===
                                formEdicion.idSucursal,
                            ) && (
                              <SelectItem value={formEdicion.idSucursal}>
                                {editando.sucursal ??
                                  `Sucursal #${formEdicion.idSucursal}`}
                              </SelectItem>
                            )}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 py-1">
                <div>
                  <Label
                    htmlFor="editar-estado"
                    className="text-sm font-medium"
                  >
                    Usuario activo
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Si lo desactivas, el usuario no podrá iniciar sesión.
                  </p>
                </div>
                <Switch
                  id="editar-estado"
                  checked={formEdicion.estado === "ACTIVO"}
                  onCheckedChange={(checked) =>
                    setFormEdicion((prev) =>
                      prev
                        ? {
                            ...prev,
                            estado: checked ? "ACTIVO" : "INACTIVO",
                          }
                        : prev,
                    )
                  }
                />
              </div>

              <Accordion type="single" collapsible>
                <AccordionItem
                  value="ajustes-avanzados"
                  className="border-b-0"
                >
                  <AccordionTrigger className="py-1 text-sm font-medium hover:no-underline">
                    Ajustes avanzados
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2 pt-1 pb-2">
                    <div className="flex items-center justify-between gap-3 py-1">
                      <div>
                        <Label
                          htmlFor="editar-acceso-pos"
                          className="text-sm font-medium"
                        >
                          Acceso a POS
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          {formEdicion.rol === "ADMINISTRADOR"
                            ? "El administrador tiene acceso completo automático."
                            : "Permite iniciar sesión en el POS de Kiments."}
                        </p>
                      </div>
                      <Switch
                        id="editar-acceso-pos"
                        checked={
                          formEdicion.rol === "ADMINISTRADOR" ||
                          formEdicion.accesoPos
                        }
                        disabled={formEdicion.rol === "ADMINISTRADOR"}
                        onCheckedChange={(checked) =>
                          setFormEdicion((prev) =>
                            prev ? { ...prev, accesoPos: checked } : prev,
                          )
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 py-1">
                      <div>
                        <Label
                          htmlFor="editar-acceso-crm"
                          className="text-sm font-medium"
                        >
                          Acceso a CRM
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          {formEdicion.rol === "ADMINISTRADOR"
                            ? "El administrador tiene acceso completo automático."
                            : "Permite entrar al CRM de Kiments."}
                        </p>
                      </div>
                      <Switch
                        id="editar-acceso-crm"
                        checked={
                          formEdicion.rol === "ADMINISTRADOR" ||
                          formEdicion.accesoCrm
                        }
                        disabled={formEdicion.rol === "ADMINISTRADOR"}
                        onCheckedChange={(checked) =>
                          setFormEdicion((prev) =>
                            prev ? { ...prev, accesoCrm: checked } : prev,
                          )
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 py-1">
                      <div>
                        <Label
                          htmlFor="editar-acceso-liquidaciones"
                          className="text-sm font-medium"
                        >
                          Acceso a Liquidaciones
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          {formEdicion.rol === "ADMINISTRADOR"
                            ? "El administrador tiene acceso automático."
                            : "Permite entrar al panel de Liquidaciones con esta cuenta."}
                        </p>
                      </div>
                      <Switch
                        id="editar-acceso-liquidaciones"
                        checked={
                          formEdicion.rol === "ADMINISTRADOR" ||
                          formEdicion.accesoLiquidaciones
                        }
                        disabled={formEdicion.rol === "ADMINISTRADOR"}
                        onCheckedChange={(checked) =>
                          setFormEdicion((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  accesoLiquidaciones: checked,
                                }
                              : prev,
                          )
                        }
                      />
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>

              {errorEdicion && (
                <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {errorEdicion}
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={cerrarEdicion}
                  disabled={guardandoEdicion}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={guardandoEdicion}>
                  {guardandoEdicion ? "Guardando…" : "Guardar cambios"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={eliminarTarget !== null}
        onOpenChange={(open) => {
          if (!open && !eliminando) setEliminarTarget(null);
        }}
      >
        <DialogContent
          className="sm:max-w-md"
          showCloseButton={!eliminando}
        >
          <DialogHeader>
            <DialogTitle>Eliminar usuario</DialogTitle>
            <DialogDescription>
              ¿Estás seguro de eliminar a{" "}
              <span className="font-semibold text-foreground">
                {eliminarTarget?.nombre}
              </span>
              ? Esta acción desactivará al usuario del sistema.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEliminarTarget(null)}
              disabled={eliminando}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void eliminarUsuario()}
              disabled={eliminando}
            >
              {eliminando ? "Eliminando…" : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
