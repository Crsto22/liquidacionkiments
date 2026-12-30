export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUser {
  idUsuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  rol: string;
  estado?: string;
  dni?: string | null;
  telefono?: string | null;
  fotoPerfilUrl?: string | null;
  fechaCreacion?: string | null;
  idSucursal?: number | null;
  nombreSucursal?: string | null;
  accesoCrm?: boolean;
  accesoPos?: boolean;
  accesoLiquidaciones?: boolean;
}

export interface AuthResponse {
  access_token: string;
  user: AuthUser | null;
}

export interface BackendLoginResponse extends AuthUser {
  access_token: string;
}
