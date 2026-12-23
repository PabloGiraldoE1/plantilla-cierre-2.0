import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Incidente, normalizarNombre } from '../models/incidente';
import { EQUIPOS } from '../models/equipo';
import { EquipoService } from './equipo';

/** Claves base de los datos locales (sin sufijo de equipo). */
export const CLAVE_HISTORIAL = 'incidentes_historial';
export const CLAVE_PLANTILLAS_TECNICAS = 'plantillas_tecnicas';
export const CLAVE_RAIZALES_CUSTOM = 'raizales_custom_cache';
/** Misma clave que `CLAVE_BORRADOR` de incidente-compartido (se duplica para no acoplar servicios). */
const CLAVE_BORRADOR_LOCAL = 'borrador_incidente';

/**
 * Lee una lista JSON de localStorage de forma segura: nunca lanza y solo devuelve
 * objetos. Si el valor está corrupto lo copia a `<clave>.corrupto` antes de devolver [].
 */
export function leerListaSegura<T extends object>(clave: string): T[] {
  let data: string | null = null;
  try {
    data = localStorage.getItem(clave);
    if (data === null) return [];
    const parsed: unknown = JSON.parse(data);
    if (Array.isArray(parsed) && parsed.every((el) => typeof el === 'object' && el !== null)) {
      return parsed as T[];
    }
  } catch (error) {
    console.error(`Valor corrupto en localStorage (${clave}):`, error);
  }
  // Valor presente pero inválido: se conserva una copia para poder recuperarlo.
  try {
    if (data !== null) localStorage.setItem(`${clave}.corrupto`, data);
  } catch {
    // Sin espacio o modo privado: no hay nada más que hacer.
  }
  return [];
}

@Injectable({
  providedIn: 'root',
})
export class Storage {
  private readonly equipoService = inject(EquipoService);
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  // Claves por equipo: Suscripción conserva las originales (sufijo vacío).
  private get STORAGE_KEY(): string {
    return this.equipoService.clave(CLAVE_HISTORIAL);
  }

  /** Guarda el incidente en localStorage. Devuelve false si no se pudo persistir. */
  guardarIncidente(incidente: Incidente): boolean {
    if (!this.isBrowser) return false;

    const historial = this.obtenerHistorial();
    incidente.id = this.generarId();
    incidente.fecha = new Date();
    this.aplicarNombre(incidente, incidente.nombre);
    historial.push(incidente);
    return this.escribirHistorial(historial);
  }

  // Obtener todos los incidentes
  obtenerHistorial(): Incidente[] {
    if (!this.isBrowser) return [];
    return leerListaSegura<Incidente>(this.STORAGE_KEY);
  }

  /**
   * Cambia solo el nombre de un registro ('' lo quita); id y fecha no se tocan.
   * Devuelve false si el registro no existe o no se pudo persistir.
   */
  renombrarIncidente(id: string, nombre: string): boolean {
    if (!this.isBrowser) return false;

    const historial = this.obtenerHistorial();
    const incidente = historial.find((inc) => inc.id === id);
    if (!incidente) return false;
    this.aplicarNombre(incidente, nombre);
    return this.escribirHistorial(historial);
  }

  // Eliminar un incidente por ID
  eliminarIncidente(id: string): boolean {
    if (!this.isBrowser) return false;

    const historial = this.obtenerHistorial().filter((inc) => inc.id !== id);
    return this.escribirHistorial(historial);
  }

  // Limpiar todo el historial
  limpiarHistorial(): boolean {
    if (!this.isBrowser) return false;

    try {
      localStorage.removeItem(this.STORAGE_KEY);
      return true;
    } catch (error) {
      console.error('No se pudo limpiar el historial:', error);
      return false;
    }
  }

  /**
   * Borra los datos de TODOS los equipos (historial, plantillas, borrador y raizales
   * custom, también las copias `.corrupto`). No toca el tema ni el equipo seleccionado.
   */
  borrarDatosLocales(): void {
    if (!this.isBrowser) return;

    const bases = [
      CLAVE_HISTORIAL,
      CLAVE_PLANTILLAS_TECNICAS,
      CLAVE_BORRADOR_LOCAL,
      CLAVE_RAIZALES_CUSTOM,
    ];
    for (const equipo of EQUIPOS) {
      for (const base of bases) {
        const clave = base + equipo.storageSufijo;
        try {
          localStorage.removeItem(clave);
          localStorage.removeItem(`${clave}.corrupto`);
        } catch (error) {
          console.error(`No se pudo borrar ${clave}:`, error);
        }
      }
    }
  }

  /** Escribe el historial; false si falla (cuota llena o almacenamiento no disponible). */
  private escribirHistorial(historial: Incidente[]): boolean {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(historial));
      return true;
    } catch (error) {
      console.error('No se pudo guardar el historial:', error);
      return false;
    }
  }

  /** Asigna el nombre normalizado; si queda vacío no se guarda el campo. */
  private aplicarNombre(incidente: Incidente, nombre: string | undefined): void {
    const limpio = normalizarNombre(nombre);
    if (limpio) incidente.nombre = limpio;
    else delete incidente.nombre;
  }

  // Generar ID único
  private generarId(): string {
    return `INC-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  }
}
