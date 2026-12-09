import { TestBed } from '@angular/core/testing';
import { EQUIPOS } from '../models/equipo';
import { BackendApiService } from './backend-api';
import { CLAVE_EQUIPO, EquipoService } from './equipo';
import { IncidenteService } from './incidente';
import { Storage } from './storage';
import { instalarLocalStorageEnMemoria } from '../testing/local-storage';

function crearServicio(): EquipoService {
  TestBed.resetTestingModule();
  return TestBed.inject(EquipoService);
}

describe('EquipoService', () => {
  beforeEach(() => {
    instalarLocalStorageEnMemoria();
    localStorage.clear();
  });
  afterEach(() => localStorage.clear());

  it('usa suscripcion por defecto', () => {
    const servicio = crearServicio();
    expect(servicio.equipoId()).toBe('suscripcion');
    expect(servicio.equipo().nombre).toBe('Plataforma Suscripcion');
  });

  it('persiste la selección y la recupera', () => {
    crearServicio().seleccionar('canales-masivos');
    expect(localStorage.getItem(CLAVE_EQUIPO)).toBe('canales-masivos');
    expect(crearServicio().equipoId()).toBe('canales-masivos');
  });

  it('ignora un valor guardado inválido', () => {
    localStorage.setItem(CLAVE_EQUIPO, 'otro-equipo');
    expect(crearServicio().equipoId()).toBe('suscripcion');
  });

  it('rechaza seleccionar un equipo inválido', () => {
    const servicio = crearServicio();
    servicio.seleccionar('inventado');
    expect(servicio.equipoId()).toBe('suscripcion');
    expect(localStorage.getItem(CLAVE_EQUIPO)).toBeNull();
  });

  it('define los sufijos de almacenamiento', () => {
    const sufijos = Object.fromEntries(EQUIPOS.map((e) => [e.id, e.storageSufijo]));
    expect(sufijos).toEqual({
      suscripcion: '',
      'canales-masivos': '-canales-masivos',
      'canal-digital-venta': '-canal-digital-venta',
    });
    const servicio = crearServicio();
    expect(servicio.clave('incidentes_historial')).toBe('incidentes_historial');
    servicio.seleccionar('canal-digital-venta');
    expect(servicio.clave('incidentes_historial')).toBe('incidentes_historial-canal-digital-venta');
  });
});

describe('Datos por equipo', () => {
  beforeEach(() => {
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.resetTestingModule();
  });
  afterEach(() => localStorage.clear());

  it('Suscripcion conserva raizales, agrupadores y las 10 secciones', async () => {
    const backend = TestBed.inject(BackendApiService);
    const incidente = TestBed.inject(IncidenteService);
    const raizales = await new Promise<number>((resolve) =>
      backend.obtenerTodasLasRaizales().subscribe((r) => resolve(r.length)),
    );
    expect(backend.raizalesPredefinidas.length).toBeGreaterThan(0);
    expect(raizales).toBe(backend.raizalesPredefinidas.length);
    expect(incidente.crearSecciones().length).toBe(10);
    expect(incidente.opcionesAgrupador.length).toBeGreaterThan(0);
  });

  it.each(['canales-masivos', 'canal-digital-venta'] as const)(
    '%s no tiene raizales, agrupadores ni secciones',
    async (id) => {
      TestBed.inject(EquipoService).seleccionar(id);
      const backend = TestBed.inject(BackendApiService);
      const incidente = TestBed.inject(IncidenteService);
      const raizales = await new Promise<unknown[]>((resolve) =>
        backend.obtenerTodasLasRaizales().subscribe(resolve),
      );
      expect(raizales).toEqual([]);
      expect(incidente.crearSecciones()).toEqual([]);
      expect(incidente.opcionesAgrupador).toEqual([]);
      expect(incidente.agrupadoresPorCategoria).toEqual({});
    },
  );

  it('separa el historial por equipo sin tocar el de Suscripcion', () => {
    const equipo = TestBed.inject(EquipoService);
    const storage = TestBed.inject(Storage);
    const base = {
      causaError: 'x',
      huRaizal: '1',
      causaRaiz: 'Identificada',
      descripcionSolucion: 'y',
      confirmacionUsuario: 'Si',
    };
    storage.guardarIncidente({ ...base });
    expect(localStorage.getItem('incidentes_historial')).not.toBeNull();

    equipo.seleccionar('canales-masivos');
    expect(storage.obtenerHistorial()).toEqual([]);
    storage.guardarIncidente({ ...base });
    expect(localStorage.getItem('incidentes_historial-canales-masivos')).not.toBeNull();

    equipo.seleccionar('suscripcion');
    expect(storage.obtenerHistorial().length).toBe(1);
  });
});
