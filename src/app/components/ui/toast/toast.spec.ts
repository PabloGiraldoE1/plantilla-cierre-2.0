import { TestBed } from '@angular/core/testing';
import { Toast } from './toast';

describe('Toast', () => {
  function crear() {
    const fixture = TestBed.createComponent(Toast);
    return fixture;
  }

  it('la live region está siempre en el DOM, también oculto', async () => {
    const fixture = crear();
    await fixture.whenStable();
    const region = (fixture.nativeElement as HTMLElement).querySelector('[role="status"]')!;
    expect(region).toBeTruthy();
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.classList.contains('show')).toBe(false);
  });

  it('alterna .show y muestra mensaje e icono según el tipo', async () => {
    const fixture = crear();
    fixture.componentRef.setInput('mensaje', 'Guardado');
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('tipo', 'error');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const region = el.querySelector('[role="status"]')!;
    expect(region.classList.contains('show')).toBe(true);
    expect(region.classList.contains('tipo-error')).toBe(true);
    expect(region.textContent).toContain('Guardado');
    expect(el.querySelector('app-icon')).toBeTruthy();

    fixture.componentRef.setInput('visible', false);
    await fixture.whenStable();
    expect(el.querySelector('[role="status"]')).toBe(region);
    expect(region.classList.contains('show')).toBe(false);
  });
});
