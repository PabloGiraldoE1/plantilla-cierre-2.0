import {
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  Renderer2,
  inject,
  input,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';

const ID_ESTILO = 'app-tooltip-estilos';
const RETARDO_MOSTRAR_MS = 400;
const RETARDO_OCULTAR_MS = 120;
const MARGEN = 8;

const CSS = `
.app-tooltip {
  position: fixed;
  z-index: var(--z-tooltip, 1700);
  max-width: 260px;
  padding: 6px 10px;
  border-radius: var(--radius-sm, 8px);
  background: var(--tooltip-bg, var(--bg-inverse));
  color: var(--on-tooltip, var(--on-inverse));
  font-size: var(--text-sm, 0.875rem);
  line-height: 1.35;
  box-shadow: var(--shadow-md);
  opacity: 0;
  transition: opacity var(--dur-fast, 0.15s) var(--ease-out);
}
.app-tooltip.visible { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .app-tooltip { transition: none; }
}
`;

let contador = 0;

/**
 * Tooltip accesible (WCAG 1.4.13): hover tras 400 ms, foco inmediato, descartable con Escape
 * y persistente mientras el puntero esté sobre el propio tooltip.
 */
@Directive({
  selector: '[appTooltip]',
  host: {
    '(mouseenter)': 'programarMostrar()',
    '(mouseleave)': 'programarOcultar()',
    '(focusin)': 'mostrar()',
    '(focusout)': 'ocultar()',
  },
})
export class TooltipDirective {
  readonly appTooltip = input.required<string>();
  readonly tooltipPos = input<'top' | 'bottom'>('top');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private tooltip: HTMLElement | null = null;
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private soltarTeclado: (() => void) | null = null;
  private readonly id = `app-tooltip-${++contador}`;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.ocultar());
  }

  protected programarMostrar(): void {
    this.limpiarTemporizador();
    this.temporizador = setTimeout(() => this.mostrar(), RETARDO_MOSTRAR_MS);
  }

  protected programarOcultar(): void {
    this.limpiarTemporizador();
    this.temporizador = setTimeout(() => this.ocultar(), RETARDO_OCULTAR_MS);
  }

  protected mostrar(): void {
    this.limpiarTemporizador();
    const texto = this.appTooltip();
    if (!this.isBrowser || this.tooltip || !texto) return;

    this.inyectarEstilos();
    const el = this.renderer.createElement('span') as HTMLElement;
    el.id = this.id;
    el.className = 'app-tooltip';
    el.setAttribute('role', 'tooltip');
    el.textContent = texto;
    // Persistente: mientras el puntero esté sobre el tooltip no se oculta.
    this.renderer.listen(el, 'mouseenter', () => this.limpiarTemporizador());
    this.renderer.listen(el, 'mouseleave', () => this.programarOcultar());

    const contenedor = this.host.closest('dialog') ?? this.doc.body;
    this.renderer.appendChild(contenedor, el);
    this.tooltip = el;
    this.posicionar(el);
    el.classList.add('visible');
    this.host.setAttribute('aria-describedby', this.id);

    this.soltarTeclado = this.renderer.listen(this.doc, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape') this.ocultar();
    });
  }

  protected ocultar(): void {
    this.limpiarTemporizador();
    this.soltarTeclado?.();
    this.soltarTeclado = null;
    if (!this.tooltip) return;
    this.tooltip.remove();
    this.tooltip = null;
    this.host.removeAttribute('aria-describedby');
  }

  private posicionar(el: HTMLElement): void {
    const h = this.host.getBoundingClientRect();
    const t = el.getBoundingClientRect();
    const ventana = this.doc.defaultView;
    const alto = ventana?.innerHeight ?? 0;
    const ancho = ventana?.innerWidth ?? 0;

    let arriba = this.tooltipPos() === 'top';
    if (arriba && h.top - t.height - MARGEN < 0) arriba = false;
    else if (!arriba && alto && h.bottom + t.height + MARGEN > alto) arriba = true;

    const top = arriba ? h.top - t.height - MARGEN : h.bottom + MARGEN;
    let left = h.left + h.width / 2 - t.width / 2;
    if (ancho) left = Math.min(Math.max(left, MARGEN), Math.max(MARGEN, ancho - t.width - MARGEN));

    el.style.top = `${Math.round(top)}px`;
    el.style.left = `${Math.round(left)}px`;
  }

  private inyectarEstilos(): void {
    if (this.doc.getElementById(ID_ESTILO)) return;
    const style = this.renderer.createElement('style') as HTMLStyleElement;
    style.id = ID_ESTILO;
    style.textContent = CSS;
    this.renderer.appendChild(this.doc.head, style);
  }

  private limpiarTemporizador(): void {
    if (this.temporizador !== null) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
  }
}
