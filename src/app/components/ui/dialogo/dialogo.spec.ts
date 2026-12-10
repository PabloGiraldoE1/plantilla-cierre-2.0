import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dialogo } from './dialogo';

@Component({
  imports: [Dialogo],
  template: `
    <button id="disparador" type="button">Abrir</button>
    @if (abierto()) {
      <app-dialogo
        titulo="Confirmar"
        icono="alert"
        [cerrable]="cerrable()"
        (cerrar)="cierres = cierres + 1"
      >
        <p>Cuerpo</p>
        <button pie type="button" id="aceptar">Aceptar</button>
      </app-dialogo>
    }
  `,
})
class Host {
  abierto = signal(false);
  cerrable = signal(true);
  cierres = 0;
}

async function abrir(cerrable = true) {
  const fixture = TestBed.createComponent(Host);
  const host = fixture.componentInstance;
  host.cerrable.set(cerrable);
  await fixture.whenStable();
  const disparador = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    '#disparador',
  )!;
  document.body.appendChild(fixture.nativeElement);
  disparador.focus();
  host.abierto.set(true);
  await fixture.whenStable();
  const dialog = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
  return { fixture, host, disparador, dialog };
}

describe('Dialogo', () => {
  it('se abre, enlaza aria-labelledby al título y proyecta cuerpo y pie', async () => {
    const { fixture, dialog } = await abrir();
    expect(dialog.hasAttribute('open')).toBe(true);
    const id = dialog.getAttribute('aria-labelledby')!;
    expect(dialog.querySelector(`#${id}`)?.textContent).toContain('Confirmar');
    expect(dialog.querySelector('.cuerpo')?.textContent).toContain('Cuerpo');
    expect(dialog.querySelector('.pie #aceptar')).toBeTruthy();
    fixture.nativeElement.remove();
  });

  it('Escape (cancel) emite cerrar cuando es cerrable', async () => {
    const { fixture, host, dialog } = await abrir(true);
    const ev = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(host.cierres).toBe(1);
    fixture.nativeElement.remove();
  });

  it('Escape (cancel) no emite cerrar cuando no es cerrable y no hay botón de cierre', async () => {
    const { fixture, host, dialog } = await abrir(false);
    const ev = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(host.cierres).toBe(0);
    expect(dialog.querySelector('.cerrar')).toBeNull();
    fixture.nativeElement.remove();
  });

  it('clic en el backdrop cierra solo si es cerrable; clic en el panel no', async () => {
    const { fixture, host, dialog } = await abrir(true);
    dialog.querySelector<HTMLElement>('.panel')!.click();
    expect(host.cierres).toBe(0);
    dialog.click();
    expect(host.cierres).toBe(1);
    host.cerrable.set(false);
    await fixture.whenStable();
    dialog.click();
    expect(host.cierres).toBe(1);
    fixture.nativeElement.remove();
  });

  it('el botón de cerrar tiene aria-label y emite cerrar', async () => {
    const { fixture, host, dialog } = await abrir(true);
    const boton = dialog.querySelector<HTMLButtonElement>('.cerrar')!;
    expect(boton.getAttribute('aria-label')).toBe('Cerrar');
    boton.click();
    expect(host.cierres).toBe(1);
    fixture.nativeElement.remove();
  });

  it('al destruirse devuelve el foco al disparador', async () => {
    const { fixture, host, disparador } = await abrir();
    (document.querySelector('#aceptar') as HTMLElement).focus();
    expect(document.activeElement).not.toBe(disparador);
    host.abierto.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(disparador);
    fixture.nativeElement.remove();
  });
});
