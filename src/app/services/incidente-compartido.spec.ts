import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { FormularioIncidente } from '../components/formulario-incidente/formulario-incidente';
import { EquipoService } from './equipo';
import { CLAVE_BORRADOR, DEBOUNCE_BORRADOR_MS, IncidenteCompartido } from './incidente-compartido';
import { instalarLocalStorageEnMemoria } from '../testing/local-storage';

describe('IncidenteCompartido: borrador persistido', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.resetTestingModule();
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('guarda con debounce en la clave del equipo activo', () => {
    const servicio = TestBed.inject(IncidenteCompartido);
    servicio.setBorrador({ causaError: 'a' });
    servicio.setBorrador({ causaError: 'ab' });
    expect(localStorage.getItem(CLAVE_BORRADOR)).toBeNull();

    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);
    expect(JSON.parse(localStorage.getItem(CLAVE_BORRADOR)!)).toEqual({ causaError: 'ab' });
  });

  it('restaura el borrador persistido al crear el servicio de nuevo', () => {
    localStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ descripcionSolucion: 'hola' }));
    expect(TestBed.inject(IncidenteCompartido).getBorrador()).toEqual({
      descripcionSolucion: 'hola',
    });
  });

  it('ignora un JSON corrupto sin romper', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem(CLAVE_BORRADOR, '{no es json');
    expect(TestBed.inject(IncidenteCompartido).getBorrador()).toBeNull();
    error.mockRestore();
  });

  it('aísla el borrador por equipo y no lo borra al cambiar', () => {
    const equipo = TestBed.inject(EquipoService);
    const servicio = TestBed.inject(IncidenteCompartido);

    servicio.setBorrador({ causaError: 'suscripcion' });
    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);

    equipo.seleccionar('canales-masivos');
    servicio.limpiarBorrador(); // lo que hace App al cambiar de equipo
    expect(servicio.getBorrador()).toBeNull();
    servicio.setBorrador({ causaError: 'masivos' });
    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);

    expect(JSON.parse(localStorage.getItem(CLAVE_BORRADOR)!)).toEqual({
      causaError: 'suscripcion',
    });
    expect(JSON.parse(localStorage.getItem(`${CLAVE_BORRADOR}-canales-masivos`)!)).toEqual({
      causaError: 'masivos',
    });

    equipo.seleccionar('suscripcion');
    servicio.limpiarBorrador();
    expect(servicio.getBorrador()).toEqual({ causaError: 'suscripcion' });
  });

  it('un guardado pendiente se escribe en el equipo de origen aunque se cambie de equipo', () => {
    const equipo = TestBed.inject(EquipoService);
    const servicio = TestBed.inject(IncidenteCompartido);
    servicio.setBorrador({ causaError: 'x' });
    equipo.seleccionar('canal-digital-venta');
    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);
    expect(localStorage.getItem(CLAVE_BORRADOR)).not.toBeNull();
    expect(localStorage.getItem(`${CLAVE_BORRADOR}-canal-digital-venta`)).toBeNull();
  });

  it('descartarBorrador borra memoria, escritura pendiente y copia persistida', () => {
    const servicio = TestBed.inject(IncidenteCompartido);
    servicio.setBorrador({ causaError: 'x' });
    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);
    servicio.setBorrador({ causaError: 'y' });
    servicio.descartarBorrador();
    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);
    expect(localStorage.getItem(CLAVE_BORRADOR)).toBeNull();
    expect(servicio.getBorrador()).toBeNull();
  });

  it('no rompe si localStorage lanza por cuota', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const servicio = TestBed.inject(IncidenteCompartido);
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('cuota', 'QuotaExceededError');
    });
    servicio.setBorrador({ causaError: 'x' });
    expect(() => vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS)).not.toThrow();
    error.mockRestore();
  });
});

describe('FormularioIncidente: borrador', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [FormularioIncidente],
      providers: [provideRouter([])],
    }).compileComponents();
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('persiste lo escrito, lo restaura y lo borra al guardar el incidente', () => {
    const f1 = TestBed.createComponent(FormularioIncidente);
    f1.detectChanges();
    f1.componentInstance.formulario.patchValue({ descripcionSolucion: 'texto largo' });
    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);
    expect(JSON.parse(localStorage.getItem(CLAVE_BORRADOR)!).descripcionSolucion).toBe(
      'texto largo',
    );
    f1.destroy();

    // Simula una recarga: servicios nuevos, mismo localStorage.
    TestBed.resetTestingModule();
    const f2 = TestBed.createComponent(FormularioIncidente);
    f2.detectChanges();
    expect(f2.componentInstance.formulario.value.descripcionSolucion).toBe('texto largo');

    f2.componentInstance.formulario.patchValue({
      causaError: '6. Errores de la aplicación',
      huRaizal: '1 - x - y',
      causaRaiz: 'Identificada',
    });
    f2.componentInstance.guardarIncidente();
    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);
    expect(localStorage.getItem(CLAVE_BORRADOR)).toBeNull();
  });

  it('restaura el borrador de cada equipo al cambiar sin perder el anterior', () => {
    const fixture = TestBed.createComponent(FormularioIncidente);
    const equipo = TestBed.inject(EquipoService);
    const compartido = TestBed.inject(IncidenteCompartido);
    fixture.detectChanges();
    const form = fixture.componentInstance.formulario;

    form.patchValue({ descripcionSolucion: 'de suscripcion' });
    vi.advanceTimersByTime(DEBOUNCE_BORRADOR_MS);

    equipo.seleccionar('canales-masivos');
    compartido.limpiarBorrador();
    fixture.detectChanges();
    expect(form.value.descripcionSolucion).toBe('');
    expect(localStorage.getItem(CLAVE_BORRADOR)).not.toBeNull();

    equipo.seleccionar('suscripcion');
    compartido.limpiarBorrador();
    fixture.detectChanges();
    expect(form.value.descripcionSolucion).toBe('de suscripcion');
  });

  it('no pisa un incidente recuperado del historial', () => {
    localStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ descripcionSolucion: 'borrador' }));
    TestBed.inject(IncidenteCompartido).setIncidente({
      causaError: 'c',
      huRaizal: 'OTRO',
      causaRaiz: 'Identificada',
      descripcionSolucion: 'recuperado',
      confirmacionUsuario: 'Si',
    });
    const fixture = TestBed.createComponent(FormularioIncidente);
    fixture.detectChanges();
    expect(fixture.componentInstance.formulario.value.descripcionSolucion).toBe('recuperado');
  });
});
