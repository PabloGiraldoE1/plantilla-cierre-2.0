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
      padding: var(--space-4);
      border-radius: var(--radius-pill);
      background: var(--bg-muted);
      color: var(--text-secondary);
    }
    .titulo {
      margin: var(--space-2) 0 0;
      font-family: var(--font-heading);
      font-size: var(--text-lg);
      font-weight: 700;
      color: var(--text-strong);
    }
    .descripcion {
      margin: 0;
      max-width: 46ch;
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
