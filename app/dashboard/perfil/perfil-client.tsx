"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, ShieldCheck } from "reicon-react";
import { AvatarPerfil } from "@/components/avatar-perfil";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/lib/auth/auth-context";
import { getRoleLabel } from "@/lib/auth/roles";
import type { AuthResponse, AuthUser } from "@/lib/auth/types";
import { consultarLiquidaciones } from "@/lib/pedidos-store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const panel = "overflow-hidden bg-[#f6f8f7] ring-0 dark:bg-[#0f172a] dark:ring-1 dark:ring-white/10";
const formatoFecha = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric" });

function datosDe(usuario: AuthUser) {
  return { nombre: usuario.nombre, apellido: usuario.apellido, correo: usuario.correo, telefono: usuario.telefono ?? "" };
}

export default function PerfilPage() {
  const { user } = useAuth();
  return user ? <PerfilCuenta key={user.idUsuario} usuario={user} />
    : <p role="status" className="p-6 text-sm text-muted-foreground">Cargando perfil…</p>;
}

function PerfilCuenta({ usuario }: { usuario: AuthUser }) {
  const router = useRouter();
  const { actualizarSesion, logout } = useAuth();
  const [datos, setDatos] = useState(() => datosDe(usuario));
  const [claveCorreo, setClaveCorreo] = useState("");
  const [claves, setClaves] = useState({ actual: "", nueva: "", confirmar: "" });
  const [accion, setAccion] = useState<"datos" | "foto" | "clave" | null>(null);
  const [errorDatos, setErrorDatos] = useState("");
  const [errorFoto, setErrorFoto] = useState("");
  const [errorClave, setErrorClave] = useState("");
  const selectorFoto = useRef<HTMLInputElement>(null);

  const nombreCompleto = `${usuario.nombre} ${usuario.apellido}`.trim();
  const cambiaCorreo = datos.correo.trim().toLowerCase() !== usuario.correo.toLowerCase();
  const fecha = usuario.fechaCreacion ? new Date(usuario.fechaCreacion) : null;
  const alta = fecha && Number.isFinite(fecha.getTime()) ? formatoFecha.format(fecha) : "—";

  async function guardarDatos(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (accion) return;
    setErrorDatos("");
    setAccion("datos");
    try {
      const { user, access_token } = await consultarLiquidaciones<AuthResponse>(
        "/api/auth/perfil", "No se pudo guardar el perfil.", {
          method: "PUT", body: JSON.stringify({ ...datos, passwordActual: cambiaCorreo ? claveCorreo : undefined }),
        },
      );
      if (!user || !access_token) throw new Error("No se pudo actualizar la sesión.");
      actualizarSesion(user, access_token);
      setDatos(datosDe(user));
      setClaveCorreo("");
      toast.success("Datos del perfil actualizados.");
    } catch (error) {
      setErrorDatos(error instanceof Error ? error.message : "No se pudo guardar el perfil.");
    } finally {
      setAccion(null);
    }
  }

  async function subirFoto(archivo: File) {
    if (accion) return;
    setErrorFoto("");
    if (!archivo.type.startsWith("image/") || archivo.size === 0 || archivo.size > 3 * 1024 * 1024) {
      setErrorFoto("Selecciona una imagen de hasta 3 MB.");
      return;
    }
    setAccion("foto");
    const body = new FormData();
    body.set("file", archivo);
    try {
      const { user } = await consultarLiquidaciones<{ user: AuthUser }>(
        "/api/auth/perfil/foto", "No se pudo cambiar la foto.", { method: "PUT", body },
      );
      actualizarSesion(user);
      toast.success("Foto de perfil actualizada.");
    } catch (error) {
      setErrorFoto(error instanceof Error ? error.message : "No se pudo cambiar la foto.");
    } finally {
      setAccion(null);
    }
  }

  async function cambiarClave(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (accion) return;
    if (claves.nueva !== claves.confirmar) {
      setErrorClave("Las contraseñas no coinciden.");
      return;
    }
    setErrorClave("");
    setAccion("clave");
    try {
      await consultarLiquidaciones("/api/auth/perfil/contrasena", "No se pudo actualizar la contraseña.", {
        method: "POST",
        body: JSON.stringify({ passwordActual: claves.actual, passwordNueva: claves.nueva, confirmarPassword: claves.confirmar }),
      });
      setClaves({ actual: "", nueva: "", confirmar: "" });
      toast.success("Contraseña actualizada. Inicia sesión con la nueva contraseña.");
      await logout();
      router.replace("/login");
    } catch (error) {
      setErrorClave(error instanceof Error ? error.message : "No se pudo actualizar la contraseña.");
    } finally {
      setAccion(null);
    }
  }

  return (
    <div className="w-full p-4 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className={cn(panel, "h-fit gap-0 py-0 lg:sticky lg:top-20")}>
          <div className="flex flex-col items-center gap-3 px-6 py-6 text-center">
            <AvatarPerfil usuario={usuario} size={80} className="text-2xl" />
            <div className="min-w-0 max-w-full space-y-1">
              <p className="break-words text-lg font-semibold leading-tight">{nombreCompleto}</p>
              <p className="break-all text-sm text-muted-foreground">{usuario.correo}</p>
            </div>
            <Badge variant="outline" className="border-0 bg-secondary text-secondary-foreground">
              <ShieldCheck size={12} />
              {getRoleLabel(usuario.rol)}
            </Badge>
            <input ref={selectorFoto} type="file" accept="image/*" className="sr-only" tabIndex={-1}
              onChange={(evento) => {
                const archivo = evento.target.files?.[0];
                evento.target.value = "";
                if (archivo) void subirFoto(archivo);
              }} />
            <Button type="button" variant="outline" size="sm" className="mt-1 w-full"
              disabled={Boolean(accion)} onClick={() => selectorFoto.current?.click()}>
              <Camera size={14} data-icon="inline-start" />
              {accion === "foto" ? "Subiendo foto…" : "Cambiar foto"}
            </Button>
            {errorFoto && <p role="alert" className="text-sm text-destructive">{errorFoto}</p>}
          </div>
          <Separator />
          <dl className="space-y-3 px-6 py-5 text-sm">
            <div><dt className="text-xs text-muted-foreground">Teléfono</dt><dd>{usuario.telefono || "—"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Miembro desde</dt><dd>{alta}</dd></div>
          </dl>
        </Card>

        <div className="space-y-6">
          <Card className={cn(panel, "gap-0 py-0")}>
            <div className="border-b px-6 py-4"><h2 className="text-sm font-semibold">Información personal</h2></div>
            <form onSubmit={guardarDatos} className="space-y-5 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombres</Label>
                  <Input id="nombre" autoComplete="given-name" minLength={2} maxLength={50} required
                    value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="apellido">Apellidos</Label>
                  <Input id="apellido" autoComplete="family-name" minLength={2} maxLength={50} required
                    value={datos.apellido} onChange={(e) => setDatos({ ...datos, apellido: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="correo">Correo electrónico</Label>
                  <Input id="correo" type="email" autoComplete="email" maxLength={100} required
                    value={datos.correo} onChange={(e) => setDatos({ ...datos, correo: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telefono">Teléfono</Label>
                  <Input id="telefono" type="tel" autoComplete="tel-national" inputMode="numeric"
                    pattern="[0-9]{9}" maxLength={9} required
                    value={datos.telefono} onChange={(e) => setDatos({ ...datos, telefono: e.target.value })} />
                </div>
                {cambiaCorreo && <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="clave-correo">Contraseña actual para confirmar el cambio de correo</Label>
                  <Input id="clave-correo" type="password" autoComplete="current-password" required
                    value={claveCorreo} onChange={(e) => setClaveCorreo(e.target.value)} />
                </div>}
              </div>
              {errorDatos && <p role="alert" className="text-sm text-destructive">{errorDatos}</p>}
              <Button disabled={Boolean(accion)}>{accion === "datos" ? "Guardando…" : "Guardar cambios"}</Button>
            </form>
          </Card>

          <Card className={cn(panel, "gap-0 py-0")}>
            <div className="border-b px-6 py-4"><h2 className="text-sm font-semibold">Seguridad</h2></div>
            <form onSubmit={cambiarClave} className="max-w-xl space-y-5 p-6">
              <div className="space-y-2">
                <Label htmlFor="clave-actual">Contraseña actual</Label>
                <Input id="clave-actual" type="password" autoComplete="current-password" required
                  value={claves.actual} onChange={(e) => setClaves({ ...claves, actual: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="clave-nueva">Nueva contraseña</Label>
                  <Input id="clave-nueva" type="password" autoComplete="new-password" required minLength={8}
                    value={claves.nueva} onChange={(e) => setClaves({ ...claves, nueva: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="clave-confirmar">Confirmar contraseña</Label>
                  <Input id="clave-confirmar" type="password" autoComplete="new-password" required minLength={8}
                    value={claves.confirmar} onChange={(e) => setClaves({ ...claves, confirmar: e.target.value })} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Usa al menos 8 caracteres. La sesión se cerrará al actualizar la contraseña.</p>
              {errorClave && <p role="alert" className="text-sm text-destructive">{errorClave}</p>}
              <Button disabled={Boolean(accion)}>{accion === "clave" ? "Actualizando…" : "Actualizar contraseña"}</Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}

