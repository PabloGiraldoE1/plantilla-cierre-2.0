import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon, IconName } from '../../icon/icon';

/** Estado vacío: icono, título, descripción y acción opcional proyectada. */
@Component({
  selector: 'app-estado-vacio',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.role]': 'anunciar() ? "status" : null' },
  template: `
    <span class="icono"><app-icon [name]="icono()" [size]="32" /></span>
    <p class="titulo">{{ titulo() }}</p>
    @if (descripcion()) {
      <p class="descripcion">{{ descripcion() }}</p>
    }
    <div class="accion"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-10, 40px) var(--space-6);
      text-align: center;
    }
    .icono {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: var(--space-4);
      border: 1px solid var(--border);
      border-radius: var(--radius-pill);
      background:
        radial-gradient(circle at 50% 45%, var(--accent-soft-strong), transparent 72%),
        var(--bg-subtle);
      box-shadow: inset 0 1px 0 var(--edge-light), var(--shadow-sm);
      color: var(--brand-text);
    }
    .titulo {
      margin: var(--space-2) 0 0;
      font-family: var(--font-heading);
      font-size: var(--text-xl);
      font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1.25;
      color: var(--text-primary);
    }
    .descripcion {
      margin: 0;
      max-width: 44ch;
      font-size: var(--text-sm);
      line-height: 1.55;
      color: var(--text-secondary);
    }
    .accion {
      margin-top: var(--space-3);
    }
    .accion:empty {
      display: none;
    }
  `,
})
export class EstadoVacio {
  readonly icono = input<IconName>('inbox');
  readonly titulo = input.required<string>();
  readonly descripcion = input<string>();
  readonly anunciar = input(false);
}
