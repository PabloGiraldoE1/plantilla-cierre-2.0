import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Icon, IconName } from '../../icon/icon';

let contador = 0;

/**
 * Diálogo modal sobre `<dialog>` nativo. Se abre al crearse: úsalo dentro de un `@if`.
 * El cuerpo se proyecta por defecto y el pie con `[pie]`.
 */
@Component({
  selector: 'app-dialogo',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dlg
      class="dialogo"
      [class]="'ancho-' + ancho() + ' tono-' + tono()"
      [attr.aria-labelledby]="idTitulo"
      (cancel)="alCancelar($event)"
      (click)="alClicar($event)"
    >
      <div class="panel">
        <header class="cabecera">
          @if (icono(); as nombre) {
            <span class="icono"><app-icon [name]="nombre" [size]="22" /></span>
          }
          <h2 [id]="idTitulo">{{ titulo() }}</h2>
          @if (cerrable()) {
            <button type="button" class="cerrar" aria-label="Cerrar" (click)="cerrar.emit()">
              <app-icon name="x" [size]="18" />
            </button>
          }
        </header>
        <div class="cuerpo"><ng-content /></div>
        <footer class="pie"><ng-content select="[pie]" /></footer>
      </div>
    </dialog>
  `,
  styles: `
    .dialogo {
      /* El reset global pone margin:0 y anula el margin:auto del UA que centra el <dialog> */
      margin: auto;
      padding: 0;
      border: 1px solid var(--glass-border);
      border-radius: var(--radius-lg, 16px);
      background: var(--bg-surface);
      color: var(--text-primary);
      box-shadow: inset 0 1px 0 var(--edge-light), var(--shadow-xl);
      max-width: calc(100vw - 2 * var(--space-4));
      max-height: calc(100vh - 2 * var(--space-4));
      overflow: hidden;
      z-index: var(--z-modal);
      animation: panel-entra var(--dur) var(--ease-executive) backwards;
    }
    .dialogo::backdrop {
      background: var(--scrim);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      animation: fondo-entra var(--dur) var(--ease-executive) both;
    }
    .ancho-sm {
      width: 400px;
    }
    .ancho-md {
      width: 520px;
    }
    .ancho-lg {
      width: 720px;
    }
    .panel {
      position: relative;
      display: flex;
      flex-direction: column;
      max-height: calc(100vh - 2 * var(--space-4));
    }
    .panel::before {
      content: '';
      position: absolute;
      inset: 0 0 auto 0;
      height: 1px;
      background: var(--specular-line);
      pointer-events: none;
    }
    .cabecera {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-5) var(--space-6) var(--space-3);
    }
    h2 {
      flex: 1;
      margin: 0;
      font-family: var(--font-heading);
      font-size: var(--text-xl, 1.25rem);
      font-weight: 700;
      color: var(--text-strong);
    }
    .icono {
      display: inline-flex;
      padding: var(--space-2);
      border: 1px solid var(--accent-border);
      border-radius: var(--radius-pill);
      background: var(--accent-soft);
      color: var(--brand-text);
    }
    .tono-aviso .icono {
      border-color: transparent;
      background: var(--warning-soft);
      color: var(--warning-text);
    }
    .tono-neutro .icono {
      border-color: var(--border);
      background: var(--bg-muted);
      color: var(--text-secondary);
    }
    .cerrar {
      display: inline-flex;
      padding: var(--space-2);
      border: 0;
      border-radius: var(--radius-sm, 8px);
      background: transparent;
      color: var(--text-secondary);
      cursor: pointer;
    }
    .cerrar:hover {
      background: var(--bg-muted);
      color: var(--text-strong);
    }
    .cerrar:focus-visible {
      outline: 2px solid var(--brand-text);
      outline-offset: 2px;
    }
    .cuerpo {
      padding: var(--space-2) var(--space-6) var(--space-5);
      overflow-y: auto;
      color: var(--text-secondary);
    }
    .pie {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding: var(--space-4) var(--space-6);
      border-top: 1px solid var(--border);
      background: var(--bg-subtle);
    }
    .pie:empty {
      display: none;
    }
    @keyframes panel-entra {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.985);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }
    @keyframes fondo-entra {
      from {
        opacity: 0;
      }
      to {
        opacity: 1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .dialogo,
      .dialogo::backdrop {
        animation: none;
      }
    }
  `,
})
export class Dialogo {
  readonly titulo = input.required<string>();
  readonly icono = input<IconName>();
  readonly tono = input<'info' | 'aviso' | 'neutro'>('info');
  readonly cerrable = input(true);
  readonly ancho = input<'sm' | 'md' | 'lg'>('md');
  readonly cerrar = output<void>();

  protected readonly idTitulo = `dialogo-titulo-${++contador}`;

  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly previo: HTMLElement | null = this.isBrowser
    ? (this.doc.activeElement as HTMLElement | null)
    : null;

  constructor() {
    afterNextRender(() => {
      const el = this.dlg().nativeElement;
      if (typeof el.showModal === 'function') {
        if (!el.open) el.showModal();
      } else {
        // jsdom y navegadores antiguos: sin showModal, solo se marca como abierto.
        el.setAttribute('open', '');
      }
    });

    inject(DestroyRef).onDestroy(() => {
      if (this.previo && this.previo.isConnected) this.previo.focus();
    });
  }

  protected alCancelar(evento: Event): void {
    // Con cancel nativo el navegador cerraría el <dialog>; lo controla el padre.
    evento.preventDefault();
    if (this.cerrable()) this.cerrar.emit();
  }

  protected alClicar(evento: MouseEvent): void {
    // El panel cubre todo el <dialog>: un clic con target = <dialog> es el backdrop.
    if (evento.target === this.dlg().nativeElement && this.cerrable()) this.cerrar.emit();
  }
}
