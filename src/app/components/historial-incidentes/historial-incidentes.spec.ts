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

  const cabeceras = (el: HTMLElement) =>
    [...el.querySelectorAll('th')].map((th) => th.textContent?.trim());

  it('suscripción: registros antiguos conservan Causa del Error, HU y Causa Raíz', () => {
    const el: HTMLElement = crear('suscripcion').nativeElement;
    expect(cabeceras(el)).toEqual([
      'Fecha',
      'Nombre',
      'Descripción',
      'Causa del Error',
      'HU / Motivo',
      'Causa Raíz',
      'Operatividad',
      'Acciones',
    ]);
    expect(el.querySelector('.td-hu')?.textContent).toContain('12345');
    expect(el.querySelector('.td-agrupador')).toBeNull();
  });

  it('suscripción: sin registros antiguos solo muestra descripción y operatividad', () => {
    const nuevo: Incidente = { descripcionSolucion: 'Nuevo', confirmacionUsuario: 'Si' };
    const el: HTMLElement = crear('suscripcion', [nuevo]).nativeElement;
    expect(cabeceras(el)).toEqual(['Fecha', 'Nombre', 'Descripción', 'Operatividad', 'Acciones']);
  });

  it.each(['canales-masivos', 'canal-digital-venta'])(
    '%s: muestra agrupador y descripción, sin Causa/HU/Raíz',
    (equipo) => {
      const el: HTMLElement = crear(equipo, [
        { ...INCIDENTE, causaError: '', huRaizal: '', causaRaiz: '' },
      ]).nativeElement;
      expect(cabeceras(el)).toEqual([
        'Fecha',
        'Nombre',
        'Agrupador',
        'Descripción',
        'Operatividad',
        'Acciones',
      ]);
      expect(el.querySelector('.td-agrupador')?.textContent).toContain('382|Facturación');
      expect(el.querySelector('.td-descripcion')?.textContent).toContain('Se reinició');
      expect(el.querySelector('.td-hu')).toBeNull();
      expect(el.querySelector('.td-raiz')).toBeNull();
    },
  );

  it.each(['suscripcion', 'canales-masivos'])(
    '%s: copiar solo incluye descripción y operatividad',
    (equipo) => {
      const f = crear(equipo);
      f.componentInstance.copiarIncidente(f.componentInstance.historial()[0]);
      const texto = escribir.mock.calls[0][0] as string;
      expect(texto).toContain('* Descripción de Solución: Se reinició el servicio');
      expect(texto).toContain('* Confirmar Operatividad del Usuario Afectado: Si');
      expect(texto).not.toContain('Causa del Error');
      expect(texto).not.toContain('HU Raizal');
      expect(texto).not.toContain('Causa Raíz');
    },
  );

  it('buscar filtra por agrupador', () => {
    const otro: Incidente = { ...INCIDENTE, agrupador: '616|Recargas', descripcionSolucion: 'x' };
    const f = crear('canales-masivos', [INCIDENTE, otro]);
    const c = f.componentInstance;
    c.searchTerm = 'recargas';
    c.buscar();
    expect(c.filteredHistorial().length).toBe(1);
    expect(c.filteredHistorial()[0].agrupador).toBe('616|Recargas');
  });

  const EQUIPOS_PRUEBA = ['suscripcion', 'canales-masivos', 'canal-digital-venta'] as const;

  describe.each(EQUIPOS_PRUEBA)('%s: historial con nombres', (equipo) => {
    it('guarda, lista y busca por nombre sin distinguir mayúsculas ni tildes', () => {
      const f = crear(equipo, [{ ...INCIDENTE, nombre: '  Caída de Pólizas  ' }, INCIDENTE]);
      const c = f.componentInstance;
      expect(c.historial()[1].nombre).toBe('Caída de Pólizas');
      expect('nombre' in c.historial()[0]).toBe(false);
      expect(f.nativeElement.textContent).toContain('Caída de Pólizas');

      for (const termino of ['CAIDA', 'polizas', ' caída ']) {
        c.searchTerm = termino;
        c.buscar();
        expect(c.filteredHistorial().length).toBe(1);
      }
      c.searchTerm = 'reinicio';
      c.buscar();
      expect(c.filteredHistorial().length).toBe(2);
      c.searchTerm = c.formatearFecha(c.historial()[0].fecha).slice(0, 10);
      c.buscar();
      expect(c.filteredHistorial().length).toBe(2);
    });

    it('renombra un registro antiguo sin cambiar id ni fecha, y vacío quita el nombre', () => {
      const c = crear(equipo).componentInstance;
      const { id, fecha } = c.historial()[0];

      c.iniciarRenombrado(c.historial()[0]);
      c.nombreEnEdicion = 'x'.repeat(100);
      c.guardarNombre();
      expect(c.historial()[0].nombre).toBe('x'.repeat(80));
      expect(c.historial()[0].id).toBe(id);
      expect(c.historial()[0].fecha).toBe(fecha);
      expect(c.editandoId()).toBeNull();

      c.iniciarRenombrado(c.historial()[0]);
      c.nombreEnEdicion = '   ';
      c.guardarNombre();
      expect('nombre' in c.historial()[0]).toBe(false);
    });

    it('eliminar quita solo ese registro', () => {
      const c = crear(equipo, [{ ...INCIDENTE, nombre: 'a' }, { ...INCIDENTE, nombre: 'b' }])
        .componentInstance;
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      c.eliminarIncidente(c.historial()[0].id);
      expect(c.historial().map((i) => i.nombre)).toEqual(['a']);
    });

    it('cambiar de equipo cancela la edición, conserva la búsqueda y aísla los datos', () => {
      const otro = EQUIPOS_PRUEBA.find((e) => e !== equipo)!;
      TestBed.inject(EquipoService).seleccionar(otro);
      TestBed.inject(Storage).guardarIncidente({ ...INCIDENTE, nombre: 'ajeno' });
      const f = crear(equipo, [{ ...INCIDENTE, nombre: 'propio' }]);
      const c = f.componentInstance;
      expect(c.historial().map((i) => i.nombre)).toEqual(['propio']);
      c.searchTerm = 'ajeno';
      c.buscar();
      expect(c.filteredHistorial().length).toBe(0);
      c.searchTerm = 'propio';
      c.buscar();
      c.iniciarRenombrado(c.historial()[0]);
      const idPropio = c.historial()[0].id!;

      TestBed.inject(EquipoService).seleccionar(otro);
      f.detectChanges();

      expect(c.editandoId()).toBeNull();
      expect(f.nativeElement.querySelector('.nombre-input')).toBeNull();
      expect(c.historial().map((i) => i.nombre)).toEqual(['ajeno']);
      expect(c.filteredHistorial().length).toBe(0);
      expect(TestBed.inject(Storage).renombrarIncidente(idPropio, 'z')).toBe(false);
    });
  });

  it('en la edición inline Enter guarda y Escape cancela', async () => {
    const f = crear('canales-masivos');
    const el: HTMLElement = f.nativeElement;
    const editar = async (valor: string, tecla: string) => {
      el.querySelector<HTMLButtonElement>('.action-rename')!.click();
      f.detectChanges();
      await f.whenStable();
      const input = el.querySelector<HTMLInputElement>('.nombre-input')!;
      input.value = valor;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: tecla }));
      f.detectChanges();
    };

    await editar('Mi caso', 'Enter');
    expect(el.querySelector('.nombre-input')).toBeNull();
    expect(el.querySelector('.nombre-text')?.textContent).toContain('Mi caso');
    await editar('Otro', 'Escape');
    expect(el.querySelector('.nombre-input')).toBeNull();
    expect(f.componentInstance.historial()[0].nombre).toBe('Mi caso');
  });

  it('lista del registro más reciente al más antiguo', () => {
    const c = crear('suscripcion', [
      { ...INCIDENTE, nombre: 'viejo' },
      { ...INCIDENTE, nombre: 'nuevo' },
    ]).componentInstance;
    expect(c.historial().map((i) => i.nombre)).toEqual(['nuevo', 'viejo']);
    expect(c.filteredHistorial().map((i) => i.nombre)).toEqual(['nuevo', 'viejo']);
  });

  it.each(['eliminar', 'limpiar'])('si falla %s avisa con error y conserva la lista', (accion) => {
    const c = crear('suscripcion').componentInstance;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fallar = () => {
      throw new DOMException('bloqueado', 'SecurityError');
    };
    vi.spyOn(localStorage, 'setItem').mockImplementation(fallar);
    vi.spyOn(localStorage, 'removeItem').mockImplementation(fallar);

    if (accion === 'eliminar') c.eliminarIncidente(c.historial()[0].id);
    else c.limpiarHistorial();

    expect(c.tipoToast).toBe('error');
    expect(c.historial().length).toBe(1);
  });

  it('si no se puede renombrar avisa con error y mantiene la edición', () => {
    const c = crear('suscripcion').componentInstance;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('lleno', 'QuotaExceededError');
    });
    c.iniciarRenombrado(c.historial()[0]);
    c.nombreEnEdicion = 'nuevo';
    c.guardarNombre();
    expect(c.tipoToast).toBe('error');
    expect(c.editandoId()).not.toBeNull();
  });
});
