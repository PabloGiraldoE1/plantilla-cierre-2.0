import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TooltipDirective } from './tooltip';

@Component({
  imports: [TooltipDirective],
  template: `<button id="b" type="button" appTooltip="Ayuda útil">Info</button>`,
})
class Host {}

describe('TooltipDirective', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.querySelectorAll('.app-tooltip').forEach((n) => n.remove());
  });

  async function crear() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    vi.useFakeTimers();
    const boton = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    return { fixture, boton };
  }

  it('muestra en hover tras 400 ms con aria-describedby', async () => {
    const { boton } = await crear();
    boton.dispatchEvent(new Event('mouseenter'));
    vi.advanceTimersByTime(399);
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    vi.advanceTimersByTime(1);
    const tip = document.querySelector('[role="tooltip"]')!;
    expect(tip.textContent).toBe('Ayuda útil');
    expect(boton.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('muestra al instante en focusin y Escape lo oculta', async () => {
    const { boton } = await crear();
    boton.dispatchEvent(new Event('focusin'));
    expect(document.querySelector('[role="tooltip"]')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    expect(boton.hasAttribute('aria-describedby')).toBe(false);
  });

  it('mouseleave y focusout lo ocultan; pasar sobre el tooltip lo mantiene', async () => {
    const { boton } = await crear();
    boton.dispatchEvent(new Event('focusin'));
    boton.dispatchEvent(new Event('mouseleave'));
    document.querySelector('[role="tooltip"]')!.dispatchEvent(new Event('mouseenter'));
    vi.advanceTimersByTime(500);
    expect(document.querySelector('[role="tooltip"]')).toBeTruthy();
    boton.dispatchEvent(new Event('focusout'));
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });

  it('se limpia al destruirse', async () => {
    const { fixture, boton } = await crear();
    boton.dispatchEvent(new Event('focusin'));
    fixture.destroy();
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });
});
