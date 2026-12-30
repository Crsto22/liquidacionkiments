export type BancoCobro = string;

export type MetodoCobro = {
  id: string;
  nombre: string;
  activo: boolean;
  requiereBanco: boolean;
};

export type OpcionCuentaCobro = { metodoId: string; banco: string };

export type CuentaRegistrada = {
  id: string;
  titular: string;
  banco: BancoCobro | null;
};

export type CuentaCobro = CuentaRegistrada & { metodo: string };

export type TitularCobro = {
  id: string;
  titular: string;
  tipos: string[];
  opciones: OpcionCuentaCobro[];
};

export function etiquetaCuenta(cuenta: CuentaRegistrada | null | undefined) {
  if (!cuenta) return "Cuenta sin registrar";
  return cuenta.banco ? cuenta.titular + " · " + cuenta.banco : cuenta.titular;
}
