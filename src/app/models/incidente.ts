export interface Incidente {
  id?: string;
  fecha?: Date;
  causaError: string;
  huRaizal: string;
  huRaizalOtro?: string;
  causaRaiz: string;
  descripcionSolucion: string;
  confirmacionUsuario: string;
  /** Agrupador elegido ('ID|Nombre'); solo en equipos con interfaz unificada. Opcional por retrocompatibilidad. */
  agrupador?: string;
}
