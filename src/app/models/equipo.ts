// Solo tipos de otros módulos: evita dependencias circulares en tiempo de ejecución.
import type { HURaizal } from '../services/backend-api';
import type { AppTicketSection } from '../services/incidente';

export type EquipoId = 'suscripcion' | 'canales-masivos' | 'canal-digital-venta';

/**
 * Configuración de un equipo. Para añadir datos a un equipo basta con rellenar
 * `raizales`, `agrupadoresPorCategoria` y/o `secciones` en su entrada de `EQUIPOS`;
 * los servicios y componentes no necesitan cambios.
 */
export interface EquipoConfig {
  id: EquipoId;
  nombre: string;
  /** true: usa los catálogos base (raizales predefinidas, agrupadores y secciones de Suscripción). */
  usaCatalogosBase: boolean;
  /** Sufijo de las claves de localStorage ('' conserva las claves originales). */
  storageSufijo: string;
  /** Raizales propias del equipo (solo si !usaCatalogosBase). */
  raizales?: HURaizal[];
  /** Agrupadores por categoría propios del equipo (solo si !usaCatalogosBase). */
  agrupadoresPorCategoria?: Record<string, string[]>;
  /** Secciones del generador de External Ticket propias del equipo (solo si !usaCatalogosBase). */
  secciones?: AppTicketSection[];
}

export const EQUIPO_POR_DEFECTO: EquipoId = 'suscripcion';

export const EQUIPOS: readonly EquipoConfig[] = [
  {
    id: 'suscripcion',
    nombre: 'Plataforma Suscripcion',
    usaCatalogosBase: true,
    storageSufijo: '',
  },
  {
    id: 'canales-masivos',
    nombre: 'Canales Masivos',
    usaCatalogosBase: false,
    storageSufijo: '-canales-masivos',
  },
  {
    id: 'canal-digital-venta',
    nombre: 'Canal Digital Venta',
    usaCatalogosBase: false,
    storageSufijo: '-canal-digital-venta',
  },
];
