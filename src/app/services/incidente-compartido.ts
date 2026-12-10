import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Incidente } from '../models/incidente';
import { EquipoService } from './equipo';

/** Clave base del borrador persistido; se le añade el sufijo del equipo activo. */
export const CLAVE_BORRADOR = 'borrador_incidente';
/** Espera antes de escribir en localStorage tras el último cambio del formulario. */
export const DEBOUNCE_BORRADOR_MS = 300;

@Injectable({
  providedIn: 'root',
})
export class IncidenteCompartido {
  private readonly equipoService = inject(EquipoService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private incidenteRecuperado = signal<Incidente | null>(null);
  private borrador = signal<Partial<Incidente> | null>(null);
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  setIncidente(incidente: Incidente): void {
    this.incidenteRecuperado.set(incidente);
  }

  getIncidente(): Incidente | null {
    return this.incidenteRecuperado();
  }

  limpiarIncidente(): void {
    this.incidenteRecuperado.set(null);
  }

  /** Guarda el borrador en memoria y programa su escritura (con debounce) en localStorage. */
  setBorrador(valores: Partial<Incidente>): void {
    this.borrador.set(valores);
    if (!this.isBrowser) return;
    // La clave se fija ahora: si el equipo cambia antes de que venza el debounce,
    // el borrador se escribe igualmente en el equipo al que pertenece.
    const clave = this.equipoService.clave(CLAVE_BORRADOR);
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      this.escribir(clave, valores);
    }, DEBOUNCE_BORRADOR_MS);
  }

  /** Borrador en memoria o, si no hay, el persistido del equipo activo. */
  getBorrador(): Partial<Incidente> | null {
    return this.borrador() ?? this.leerPersistido();
  }

  /** Limpia solo la copia en memoria (p. ej. al cambiar de equipo); no toca localStorage. */
  limpiarBorrador(): void {
    this.borrador.set(null);
  }

  /** Descarta el borrador en memoria y el persistido del equipo activo (guardar o limpiar). */
  descartarBorrador(): void {
    this.borrador.set(null);
    if (this.temporizador) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
    if (!this.isBrowser) return;
    try {
      localStorage.removeItem(this.equipoService.clave(CLAVE_BORRADOR));
    } catch (error) {
      console.error('No se pudo borrar el borrador persistido:', error);
    }
  }

  private escribir(clave: string, valores: Partial<Incidente>): void {
    try {
      localStorage.setItem(clave, JSON.stringify(valores));
    } catch (error) {
      // Cuota llena o almacenamiento no disponible: el borrador sigue en memoria.
      console.error('No se pudo persistir el borrador:', error);
    }
  }

  private leerPersistido(): Partial<Incidente> | null {
    if (!this.isBrowser) return null;
    try {
      const data = localStorage.getItem(this.equipoService.clave(CLAVE_BORRADOR));
      if (!data) return null;
      const valor: unknown = JSON.parse(data);
      return valor && typeof valor === 'object' && !Array.isArray(valor)
        ? (valor as Partial<Incidente>)
        : null;
    } catch (error) {
      console.error('Borrador persistido inválido; se ignora:', error);
      return null;
    }
  }
}
