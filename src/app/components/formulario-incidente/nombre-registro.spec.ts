import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { EquipoService } from '../../services/equipo';
import { IncidenteCompartido } from '../../services/incidente-compartido';
import { Storage } from '../../services/storage';
import { instalarLocalStorageEnMemoria } from '../../testing/local-storage';
import { FormularioIncidente } from './formulario-incidente';

function crear(equipoId: string) {
  TestBed.inject(EquipoService).seleccionar(equipoId);
  const fixture = TestBed.createComponent(FormularioIncidente);
  fixture.detectChanges();
  return fixture;
}

const VALORES = {
  causaError: '6. Errores de la aplicación',
  huRaizal: 'OTRO',
  causaRaiz: 'Identificada',
  descripcionSolucion: 'Se reinició el servicio',
  nombre: 'Mi registro',
};

describe('FormularioIncidente: nombre del registro', () => {
  beforeEach(() => {
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(['suscripcion', 'canales-masivos', 'canal-digital-venta'])(
    '%s: se guarda, no sale en la plantilla y se limpia',
    async (equipo) => {
      const f = crear(equipo);
      const c = f.componentInstance;
      expect(f.nativeElement.querySelectorAll('input#nombre').length).toBe(1);
      c.formulario.patchValue(VALORES);
      await c.generarTexto();
      expect(c.textoGenerado).toContain('Se reinició');
      expect(c.textoGenerado).not.toContain('Mi registro');

      c.guardarIncidente();
      expect(TestBed.inject(Storage).obtenerHistorial()[0].nombre).toBe('Mi registro');
      expect(c.formulario.value.nombre).toBe('');
    },
  );

  it('al recuperar muestra el aviso y actualiza el borrador sin editar nada', () => {
    const compartido = TestBed.inject(IncidenteCompartido);
    compartido.setBorrador({ descripcionSolucion: 'borrador anterior' });
    compartido.setIncidente({ ...VALORES, confirmacionUsuario: 'Si' });

    const f = crear('canales-masivos');

    expect(f.nativeElement.textContent).toContain('Incidente recuperado en el formulario');
    expect(compartido.getBorrador()?.descripcionSolucion).toBe('Se reinició el servicio');
    f.destroy();
    expect(crear('canales-masivos').componentInstance.formulario.value.nombre).toBe('Mi registro');
  });

  it('el borrador y el registro recuperado restauran el nombre', () => {
    const compartido = TestBed.inject(IncidenteCompartido);
    compartido.setBorrador({ nombre: 'del borrador' });
    expect(crear('canales-masivos').componentInstance.formulario.value.nombre).toBe('del borrador');

    compartido.setIncidente({ ...VALORES, confirmacionUsuario: 'Si', nombre: 'recuperado' });
    expect(crear('canales-masivos').componentInstance.formulario.value.nombre).toBe('recuperado');
  });
});
