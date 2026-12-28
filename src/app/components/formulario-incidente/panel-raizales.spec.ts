import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { BackendApiService } from '../../services/backend-api';
import { EquipoService } from '../../services/equipo';
import { IncidenteCompartido } from '../../services/incidente-compartido';
import { Storage } from '../../services/storage';
import { instalarLocalStorageEnMemoria } from '../../testing/local-storage';
import { FormularioIncidente } from './formulario-incidente';

function crear(equipoId = 'suscripcion') {
  TestBed.inject(EquipoService).seleccionar(equipoId);
  const fixture = TestBed.createComponent(FormularioIncidente);
  fixture.detectChanges();
  return fixture;
}

describe('FormularioIncidente: Suscripción unificada y panel de raizales', () => {
  let escribir: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
    escribir = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: escribir },
      configurable: true,
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('muestra la lista, el aviso de BMC y el enlace a agrupadores, sin los campos antiguos', () => {
    const el: HTMLElement = crear().nativeElement;
    const total = TestBed.inject(BackendApiService).raizalesPredefinidas.length;
    expect(el.querySelectorAll('.raizal-item').length).toBe(total);
    expect(el.querySelector('.aviso-bmc')?.textContent).toContain(
      'Coloca la raizal en el campo Raizal de BMC y coloca el External Ticket',
    );
    expect(el.querySelector('.aviso-bmc a')?.getAttribute('href')).toBe('/agrupadores');
    for (const id of ['causaError', 'causaRaiz', 'huRaizal']) {
      expect(el.querySelector('#' + id)).toBeNull();
    }
    expect(el.querySelectorAll('.segmentado input[type="radio"]').length).toBe(2);
  });

  it('incluye las raizales personalizadas, filtra sin tildes y copia el número', async () => {
    localStorage.setItem(
      'raizales_custom_cache',
      JSON.stringify([{ numero_historia: '42', tipo: 'Mejora', descripcion: 'Póliza rara' }]),
    );
    const f = crear();
    const c = f.componentInstance;
    c.busquedaRaizal.set('poliza rara');
    f.detectChanges();
    const items = f.nativeElement.querySelectorAll('.raizal-item');
    expect(items.length).toBe(1);

    items[0].click();
    await f.whenStable();
    expect(escribir).toHaveBeenCalledWith('42');
    expect(c.raizalCopiada()).toBe('42');
    expect(c.formulario.value).not.toHaveProperty('huRaizal');
  });

  it('cada entrada muestra solo HU y Motivo', () => {
    const el: HTMLElement = crear().nativeElement;
    const raizal = TestBed.inject(BackendApiService).raizalesPredefinidas[0];
    const encabezado = Array.from(el.querySelectorAll('.raizal-encabezado span'), (s) =>
      s.textContent?.trim(),
    );
    expect(encabezado).toEqual(['HU', 'Motivo']);
    const item = el.querySelector('.raizal-item')!;
    expect(item.querySelectorAll(':scope > span').length).toBe(2);
    expect(item.textContent).not.toContain(raizal.tipo);
  });

  it('genera el texto sin exigir raizal', async () => {
    const c = crear().componentInstance;
    c.formulario.patchValue({ descripcionSolucion: 'Se reinició' });
    await c.generarTexto();
    expect(c.textoGenerado).toContain('* Descripción de Solución:');
    expect(c.textoGenerado).not.toContain('HU Raizal');
  });

  it('recupera un registro antiguo ignorando los campos que ya no existen', () => {
    TestBed.inject(IncidenteCompartido).setIncidente({
      causaError: '6. Errores de la aplicación',
      huRaizal: 'OTRO',
      huRaizalOtro: 'Falla',
      causaRaiz: 'Identificada',
      descripcionSolucion: 'Antiguo',
      confirmacionUsuario: 'No',
    });
    const c = crear().componentInstance;
    expect(c.formulario.valid).toBe(true);
    expect(c.formulario.value.confirmacionUsuario).toBe('No');

    c.guardarIncidente();
    const guardado = TestBed.inject(Storage).obtenerHistorial()[0];
    expect(guardado.descripcionSolucion).toBe('Antiguo');
    expect(guardado.causaError).toBeUndefined();
  });

  it.each(['canales-masivos', 'canal-digital-venta'])('%s no muestra el panel', (equipo) => {
    expect(crear(equipo).nativeElement.querySelector('.panel-raizales')).toBeNull();
  });
});
