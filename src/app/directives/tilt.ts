import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  inject,
  input,
} from '@angular/core';

/** Solo ratón con puntero fino y sin preferencia de movimiento reducido. */
const CONSULTA = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

/**
 * Brillo que sigue al cursor y, opcionalmente, inclinación 3D.
 * Solo publica variables CSS (--mx, --my, --rx, --ry); el aspecto lo decide cada hoja de estilos.
 * `appTilt` es la inclinación máxima en grados: 0 (por defecto) deja el elemento plano.
 */
@Directive({ selector: '[appTilt]' })
export class TiltDirective {
  readonly appTilt = input(0, { transform: (v: number | string) => Number(v) || 0 });

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;

    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const ventana = inject(DOCUMENT).defaultView;
    if (!ventana) return;

    let cuadro = 0;
    let x = 0;
    let y = 0;

    const pintar = (): void => {
      cuadro = 0;
      const caja = el.getBoundingClientRect();
      if (!caja.width || !caja.height) return;
      const px = x - caja.left;
      const py = y - caja.top;
      el.style.setProperty('--mx', `${Math.round(px)}px`);
      el.style.setProperty('--my', `${Math.round(py)}px`);

      const maximo = this.appTilt();
      if (!maximo) return;
      el.style.setProperty('--ry', `${((px / caja.width - 0.5) * 2 * maximo).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${((0.5 - py / caja.height) * 2 * maximo).toFixed(2)}deg`);
    };

    const mover = (evento: PointerEvent): void => {
      if (evento.pointerType !== 'mouse' || !ventana.matchMedia?.(CONSULTA).matches) return;
      x = evento.clientX;
      y = evento.clientY;
      cuadro ||= ventana.requestAnimationFrame(pintar);
    };

    const salir = (): void => {
      ventana.cancelAnimationFrame(cuadro);
      cuadro = 0;
      for (const variable of ['--mx', '--my', '--rx', '--ry']) el.style.removeProperty(variable);
    };

    // Listeners nativos: mover el ratón no dispara detección de cambios de Angular.
    el.addEventListener('pointermove', mover, { passive: true });
    el.addEventListener('pointerleave', salir);
    inject(DestroyRef).onDestroy(() => {
      salir();
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerleave', salir);
    });
  }
}
