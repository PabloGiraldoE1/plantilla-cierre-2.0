// Solo tipos de otros módulos: evita dependencias circulares en tiempo de ejecución.
import type { HURaizal } from '../services/backend-api';
import type { AppTicketSection } from '../services/incidente';
import { AGRUPADORES_CANALES_MASIVOS } from './agrupadores-canales-masivos';

/** Agrupador con identificador: el ID es el código de la herramienta de tickets (p. ej. 382). */
export interface AgrupadorItem {
  id: string;
  nombre: string;
}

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
  /** true: el equipo tiene la pestaña Agrupadores (generador de External Ticket). */
  pestanaAgrupadores?: boolean;
  /** true: la plantilla de cierre muestra la lista de raizales para consulta. */
  panelRaizales?: boolean;
  /** Catálogo plano de agrupadores con ID, mostrado como panel en la plantilla de cierre. */
  agrupadores?: readonly AgrupadorItem[];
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
    pestanaAgrupadores: true,
    panelRaizales: true,
  },
  {
    id: 'canales-masivos',
    nombre: 'Canales Masivos',
    usaCatalogosBase: false,
    storageSufijo: '-canales-masivos',
    agrupadores: AGRUPADORES_CANALES_MASIVOS,
  },
  {
    id: 'canal-digital-venta',
    nombre: 'Canal Digital Venta',
    usaCatalogosBase: false,
    storageSufijo: '-canal-digital-venta',
  },
];
