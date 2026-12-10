import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icon, IconName } from '../../icon/icon';

export type TipoToast = 'exito' | 'aviso' | 'error' | 'info';

const ICONOS: Record<TipoToast, IconName> = {
  exito: 'check-circle',
  aviso: 'alert',
  error: 'x-circle',
  info: 'info',
};

/** Notificación temporal. La live region siempre existe; solo alterna la clase `.show`. */
@Component({
  selector: 'app-toast',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="toast"
      role="status"
      aria-live="polite"
      [class]="'tipo-' + tipo()"
      [class.show]="visible()"
    >
      @if (visible()) {
        <app-icon [name]="icono()" [size]="20" />
        <span>{{ mensaje() }}</span>
      }
    </div>
  `,
  styles: `
    .toast {
      position: fixed;
      right: var(--space-6);
      bottom: var(--space-6);
      z-index: var(--z-toast);
      display: flex;
      align-items: center;
      gap: var(--space-3);
      max-width: min(420px, calc(100vw - 2 * var(--space-6)));
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md);
      border-left: 4px solid var(--toast-acento);
      background: var(--bg-inverse);
      color: var(--on-inverse);
      box-shadow: var(--shadow-lg);
      opacity: 0;
      visibility: hidden;
      transform: translateY(12px);
      pointer-events: none;
      transition:
        opacity var(--dur) var(--ease-out),
        transform var(--dur) var(--ease-out),
        visibility 0s linear var(--dur);
    }
    .toast.show {
      opacity: 1;
      visibility: visible;
      transform: translateY(0);
      pointer-events: auto;
      transition-delay: 0s;
    }
    .toast:not(.show) {
      padding: 0;
      border: 0;
    }
    app-icon {
      flex: none;
      color: var(--toast-acento);
    }
    .tipo-exito {
      --toast-acento: var(--color-emerald);
    }
    .tipo-aviso {
      --toast-acento: var(--color-amber);
    }
    .tipo-error {
      --toast-acento: var(--color-rose);
    }
    .tipo-info {
      --toast-acento: var(--color-cyan-lt);
    }
    @media (prefers-reduced-motion: reduce) {
      .toast {
        transition: none;
        transform: none;
      }
    }
  `,
})
export class Toast {
  readonly mensaje = input('');
  readonly visible = input(false);
  readonly tipo = input<TipoToast>('exito');
  protected readonly icono = computed(() => ICONOS[this.tipo()]);
}
