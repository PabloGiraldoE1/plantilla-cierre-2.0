import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageHeader } from './page-header';

@Component({
  imports: [PageHeader],
  template: `
    <app-page-header titulo="Historial" icono="folder" subtitulo="Busca cierres">
      <button acciones>Exportar</button>
    </app-page-header>
  `,
})
class Host {}

describe('PageHeader', () => {
  it('renderiza h1, subtítulo y proyecta las acciones', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Historial');
    expect(el.querySelector('.subtitulo')?.textContent).toContain('Busca cierres');
    expect(el.querySelector('.acciones button')?.textContent).toContain('Exportar');
    expect(el.querySelector('app-icon')).toBeTruthy();
  });
});
