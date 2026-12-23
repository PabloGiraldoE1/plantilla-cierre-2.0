import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { agrupadoresGuard } from './app.routes';
import { EquipoService } from './services/equipo';
import { instalarLocalStorageEnMemoria } from './testing/local-storage';

describe('agrupadoresGuard', () => {
  beforeEach(() => {
    instalarLocalStorageEnMemoria();
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  function ejecutar(): boolean | UrlTree {
    return TestBed.runInInjectionContext(() => agrupadoresGuard({} as never, {} as never)) as
      | boolean
      | UrlTree;
  }

  it('permite /agrupadores en Suscripción', () => {
    expect(ejecutar()).toBe(true);
  });

  it.each(['canales-masivos', 'canal-digital-venta'] as const)(
    'redirige /agrupadores a /formulario en %s',
    (id) => {
      TestBed.inject(EquipoService).seleccionar(id);
      const resultado = ejecutar();
      expect(resultado).toBeInstanceOf(UrlTree);
      expect(TestBed.inject(Router).serializeUrl(resultado as UrlTree)).toBe('/formulario');
    },
  );
});
