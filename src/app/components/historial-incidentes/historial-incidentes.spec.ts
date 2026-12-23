import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { Incidente } from '../../models/incidente';
import { EquipoService } from '../../services/equipo';
import { Storage } from '../../services/storage';
import { instalarLocalStorageEnMemoria } from '../../testing/local-storage';
import { HistorialIncidentes } from './historial-incidentes';

const INCIDENTE: Incidente = {
  causaError: 'Fallo de pago',
  huRaizal: '12345 - Mejora',
  causaRaiz: 'Identificada',
  descripcionSolucion: 'Se reinició el servicio',
  confirmacionUsuario: 'Si',
  agrupador: '382|Facturación',
};

function crear(equipoId: string, incidentes: Incidente[] = [INCIDENTE]) {
  TestBed.inject(EquipoService).seleccionar(equipoId);
  const storage = TestBed.inject(Storage);
  incidentes.forEach((i) => storage.guardarIncidente({ ...i }));
  const fixture = TestBed.createComponent(HistorialIncidentes);
  fixture.detectChanges();
  return fixture;
}

describe('HistorialIncidentes', () => {
  let escribir: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    escribir = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: escribir },
      configurable: true,
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('suscripción: tabla con Causa del Error, HU y Causa Raíz, sin agrupador', () => {
    const el: HTMLElement = crear('suscripcion').nativeElement;
    const cabeceras = [...el.querySelectorAll('th')].map((th) => th.textContent?.trim());
    expect(cabeceras).toEqual([
      'Fecha',
      'Causa del Error',
      'HU / Motivo',
      'Causa Raíz',
      'Operatividad',
      'Acciones',
    ]);
    expect(el.querySelector('.td-agrupador')).toBeNull();
  });

  it.each(['canales-masivos', 'canal-digital-venta'])(
    '%s: muestra agrupador y descripción, sin Causa/HU/Raíz',
    (equipo) => {
      const el: HTMLElement = crear(equipo).nativeElement;
      const cabeceras = [...el.querySelectorAll('th')].map((th) => th.textContent?.trim());
      expect(cabeceras).toEqual(['Fecha', 'Agrupador', 'Descripción', 'Operatividad', 'Acciones']);
      expect(el.querySelector('.td-agrupador')?.textContent).toContain('382|Facturación');
      expect(el.querySelector('.td-descripcion')?.textContent).toContain('Se reinició');
      expect(el.querySelector('.td-hu')).toBeNull();
      expect(el.querySelector('.td-raiz')).toBeNull();
    },
  );

  it('copiar en suscripción usa la plantilla completa', () => {
    const f = crear('suscripcion');
    f.componentInstance.copiarIncidente(f.componentInstance.historial()[0]);
    const texto = escribir.mock.calls[0][0] as string;
    expect(texto).toContain('* Causa del Error: Fallo de pago');
    expect(texto).toContain('* HU Raizal / Mejora: 12345');
    expect(texto).toContain('* Causa Raíz (Identificada/Sin Identificar): Identificada');
  });

  it('copiar en equipo simple solo incluye descripción y operatividad', () => {
    const f = crear('canales-masivos');
    f.componentInstance.copiarIncidente(f.componentInstance.historial()[0]);
    const texto = escribir.mock.calls[0][0] as string;
    expect(texto).toContain('* Descripción de Solución: Se reinició el servicio');
    expect(texto).toContain('* Confirmar Operatividad del Usuario Afectado: Si');
    expect(texto).not.toContain('Causa del Error');
    expect(texto).not.toContain('HU Raizal');
    expect(texto).not.toContain('Causa Raíz');
  });

  it('buscar filtra por agrupador', () => {
    const otro: Incidente = { ...INCIDENTE, agrupador: '616|Recargas', descripcionSolucion: 'x' };
    const f = crear('canales-masivos', [INCIDENTE, otro]);
    const c = f.componentInstance;
    c.searchTerm = 'recargas';
    c.buscar();
    expect(c.filteredHistorial().length).toBe(1);
    expect(c.filteredHistorial()[0].agrupador).toBe('616|Recargas');
  });
});
