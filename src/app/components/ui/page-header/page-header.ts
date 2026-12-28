import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon, IconName } from '../../icon/icon';

/** Cabecera de página: icono, título con degradado, subtítulo y acciones opcionales. */
@Component({
  selector: 'app-page-header',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div class="texto">
        <div class="fila-titulo">
          <span class="icono"><app-icon [name]="icono()" [size]="28" /></span>
          <h1>{{ titulo() }}</h1>
        </div>
        @if (subtitulo()) {
          <p class="subtitulo">{{ subtitulo() }}</p>
        }
      </div>
      <div class="acciones"><ng-content select="[acciones]" /></div>
    </header>
  `,
  styles: `
    :host {
      display: block;
    }
    .page-header {
      position: relative;
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--space-4);
      margin-bottom: var(--space-6);
      padding-bottom: var(--space-4);
      border-bottom: 1px solid var(--border);
    }
    .page-header::after {
      content: '';
      position: absolute;
      left: 0;
      bottom: -1px;
      width: 56px;
      height: 2px;
      border-radius: var(--radius-pill);
      background: var(--brand-gradient);
      transform-origin: left;
      animation: barra-acento 0.7s var(--ease-executive) both;
    }
    .fila-titulo {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      margin-bottom: var(--space-2);
    }
    .icono {
      display: inline-flex;
      padding: var(--space-2);
      border: 1px solid var(--accent-border);
      border-radius: var(--radius-md);
      background: linear-gradient(135deg, var(--accent-soft-strong) 0%, var(--bg-surface) 100%);
      box-shadow: inset 0 1px 0 var(--edge-light), var(--shadow-sm);
      color: var(--brand-text);
    }
    h1 {
      margin: 0;
      font-family: var(--font-heading);
      font-size: var(--text-3xl);
      font-weight: 800;
      line-height: 1.12;
      letter-spacing: -0.03em;
      background: var(--heading-gradient);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    .subtitulo {
      margin: 0;
      max-width: 62ch;
      color: var(--text-secondary);
      font-size: var(--text-base);
    }
    .acciones {
      display: flex;
      gap: var(--space-2);
    }
    .acciones:empty {
      display: none;
    }
    @keyframes barra-acento {
      from {
        transform: scaleX(0);
      }
      to {
        transform: scaleX(1);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .page-header::after {
        animation: none;
      }
    }
  `,
})
export class PageHeader {
  readonly titulo = input.required<string>();
  readonly icono = input.required<IconName>();
  readonly subtitulo = input<string>();
}
