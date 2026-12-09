import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { EQUIPOS, EQUIPO_POR_DEFECTO, EquipoConfig, EquipoId } from '../models/equipo';

export const CLAVE_EQUIPO = 'equipo_seleccionado';

@Injectable({
  providedIn: 'root',
})
export class EquipoService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly equipos = EQUIPOS;
  readonly equipoId = signal<EquipoId>(this.leerGuardado());
  /** Configuración del equipo activo. */
  readonly equipo = computed<EquipoConfig>(
    () => EQUIPOS.find((e) => e.id === this.equipoId()) ?? EQUIPOS[0],
  );

  seleccionar(id: EquipoId | string): void {
    if (!this.esValido(id)) return;
    this.equipoId.set(id);
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(CLAVE_EQUIPO, id);
    } catch (error) {
      console.error('No se pudo guardar el equipo seleccionado:', error);
    }
  }

  /** Clave de localStorage del equipo activo: la base más su sufijo. */
  clave(base: string): string {
    return base + this.equipo().storageSufijo;
  }

  private esValido(valor: unknown): valor is EquipoId {
    return EQUIPOS.some((e) => e.id === valor);
  }

  private leerGuardado(): EquipoId {
    if (!this.isBrowser) return EQUIPO_POR_DEFECTO;
    try {
      const valor = localStorage.getItem(CLAVE_EQUIPO);
      return this.esValido(valor) ? valor : EQUIPO_POR_DEFECTO;
    } catch {
      return EQUIPO_POR_DEFECTO;
    }
  }
}
