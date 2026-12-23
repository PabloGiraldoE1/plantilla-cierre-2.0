import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Incidente } from '../models/incidente';
import { EquipoService } from './equipo';
import { Storage } from './storage';
import { instalarLocalStorageEnMemoria } from '../testing/local-storage';

describe('Storage', () => {
  beforeEach(() => {
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.resetTestingModule();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('guarda y recupera incidentes devolviendo true', () => {
    const storage = TestBed.inject(Storage);
    expect(storage.guardarIncidente({ causaError: 'a' } as Incidente)).toBe(true);
    const lista = storage.obtenerHistorial();
    expect(lista.length).toBe(1);
    expect(lista[0].id).toMatch(/^INC-\d+-/);
  });

  it('JSON corrupto devuelve [] y conserva copia en .corrupto', () => {
    localStorage.setItem('incidentes_historial', '{no es json');
    expect(TestBed.inject(Storage).obtenerHistorial()).toEqual([]);
    expect(localStorage.getItem('incidentes_historial.corrupto')).toBe('{no es json');
  });

  it('un valor que no es array de objetos se trata como corrupto', () => {
    localStorage.setItem('incidentes_historial', '{"a":1}');
    expect(TestBed.inject(Storage).obtenerHistorial()).toEqual([]);
    localStorage.setItem('incidentes_historial', '[1,2]');
    expect(TestBed.inject(Storage).obtenerHistorial()).toEqual([]);
    expect(localStorage.getItem('incidentes_historial.corrupto')).toBe('[1,2]');
  });

  it('cuota llena: guardarIncidente devuelve false sin lanzar', () => {
    const storage = TestBed.inject(Storage);
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('lleno', 'QuotaExceededError');
    });
    expect(storage.guardarIncidente({ causaError: 'a' } as Incidente)).toBe(false);
  });

  it('borrarDatosLocales limpia todos los equipos y respeta tema y equipo', () => {
    const claves = [
      'incidentes_historial',
      'plantillas_tecnicas',
      'borrador_incidente',
      'raizales_custom_cache',
    ];
    for (const sufijo of ['', '-canales-masivos', '-canal-digital-venta']) {
      for (const base of claves) localStorage.setItem(base + sufijo, '[]');
    }
    localStorage.setItem('incidentes_historial.corrupto', 'x');
    localStorage.setItem('tema_preferido', 'dark');
    TestBed.inject(EquipoService).seleccionar('canales-masivos');

    TestBed.inject(Storage).borrarDatosLocales();

    for (const sufijo of ['', '-canales-masivos', '-canal-digital-venta']) {
      for (const base of claves) expect(localStorage.getItem(base + sufijo)).toBeNull();
    }
    expect(localStorage.getItem('incidentes_historial.corrupto')).toBeNull();
    expect(localStorage.getItem('tema_preferido')).toBe('dark');
    expect(localStorage.getItem('equipo_seleccionado')).toBe('canales-masivos');
  });
});
