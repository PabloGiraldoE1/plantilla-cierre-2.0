import { TestBed } from '@angular/core/testing';
import { AGRUPADORES_CANALES_MASIVOS } from '../models/agrupadores-canales-masivos';
import { EquipoService } from './equipo';
import { IncidenteService } from './incidente';
import { instalarLocalStorageEnMemoria } from '../testing/local-storage';

describe('IncidenteService', () => {
  let servicio: IncidenteService;

  beforeEach(() => {
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.configureTestingModule({});
    servicio = TestBed.inject(IncidenteService);
  });

  describe('agrupadorAplicaA', () => {
    it('limita PeriodStart a Cotizador Autos', () => {
      expect(servicio.agrupadorAplicaA('PeriodStart', 'Cotizador Autos')).toBe(true);
      expect(servicio.agrupadorAplicaA('PeriodStart', 'Cotizador Salud')).toBe(false);
    });

    it('muestra todos los agrupadores sin aplicativo seleccionado', () => {
      expect(servicio.agrupadorAplicaA('PeriodStart', '')).toBe(true);
    });

    it('deja sin restricción los agrupadores que no están en el mapa', () => {
      expect(servicio.agrupadorAplicaA('Firma Electronica', 'Cotizador Salud')).toBe(true);
    });
  });

  describe('catálogo de Canales Masivos', () => {
    beforeEach(() => TestBed.inject(EquipoService).seleccionar('canales-masivos'));

    it('no tiene duplicados exactos y conserva el typo original', () => {
      const claves = AGRUPADORES_CANALES_MASIVOS.map((a) => `${a.id}|${a.nombre}`);
      expect(new Set(claves).size).toBe(claves.length);
      expect(claves).toContain('382|Tranferir a la mesa');
      expect(claves.filter((c) => c === '382|Proceso Masivo Republica').length).toBe(1);
    });

    it('usa 382 salvo 616 en Intermitencias por procesos masivos', () => {
      const distintos = AGRUPADORES_CANALES_MASIVOS.filter((a) => a.id !== '382');
      expect(distintos).toEqual([{ id: '616', nombre: 'Intermitencias por procesos masivos' }]);
    });

    it('formatea y reconstruye el agrupador como ID|Nombre', () => {
      const item = servicio.catalogoAgrupadores[0];
      const texto = servicio.formatearAgrupador(item);
      expect(texto).toBe('382|Siniestro Pimas Diferidas');
      expect(servicio.buscarAgrupador(texto)).toBe(item);
      expect(servicio.buscarAgrupador('382|No existe')).toBeNull();
    });

    it('filtra por nombre o ID sin distinguir tildes ni mayúsculas', () => {
      expect(servicio.filtrarCatalogo('capacitacion').map((a) => a.nombre)).toContain(
        'Capacitación',
      );
      expect(servicio.filtrarCatalogo('616').length).toBe(1);
      expect(servicio.filtrarCatalogo('').length).toBe(AGRUPADORES_CANALES_MASIVOS.length);
    });

    it('Suscripción y Canal Digital Venta no tienen catálogo con ID', () => {
      const equipo = TestBed.inject(EquipoService);
      equipo.seleccionar('suscripcion');
      expect(servicio.catalogoAgrupadores.length).toBe(0);
      equipo.seleccionar('canal-digital-venta');
      expect(servicio.catalogoAgrupadores.length).toBe(0);
    });
  });
});
