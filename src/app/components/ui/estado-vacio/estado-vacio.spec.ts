import { TestBed } from '@angular/core/testing';
import { EstadoVacio } from './estado-vacio';

describe('EstadoVacio', () => {
  it('renderiza título y descripción sin role por defecto', async () => {
    const fixture = TestBed.createComponent(EstadoVacio);
    fixture.componentRef.setInput('titulo', 'Sin datos');
    fixture.componentRef.setInput('descripcion', 'Agrega uno');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Sin datos');
    expect(el.textContent).toContain('Agrega uno');
    expect(el.hasAttribute('role')).toBe(false);
  });

  it('con anunciar=true usa role=status', async () => {
    const fixture = TestBed.createComponent(EstadoVacio);
    fixture.componentRef.setInput('titulo', 'Sin resultados');
    fixture.componentRef.setInput('anunciar', true);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).getAttribute('role')).toBe('status');
  });
});
