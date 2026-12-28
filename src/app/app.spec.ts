import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { instalarLocalStorageEnMemoria } from './testing/local-storage';

describe('App', () => {
  beforeEach(async () => {
    instalarLocalStorageEnMemoria();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('muestra el nombre de la aplicación en la barra de navegación', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand-title')?.textContent).toContain('Gestión de Incidentes');
  });

  it('alterna entre tema claro y oscuro', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const app = fixture.componentInstance;

    const inicial = app.temaEfectivo();
    app.alternarTema();
    expect(app.temaEfectivo()).toBe(inicial === 'dark' ? 'light' : 'dark');
  });

  it('muestra un selector de equipo con etiqueta asociada y cambia de equipo', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const select = compiled.querySelector<HTMLSelectElement>('#equipo-select');
    expect(select).toBeTruthy();
    expect(compiled.querySelector('label[for="equipo-select"]')).toBeTruthy();
    expect(select!.options.length).toBe(3);

    select!.value = 'canales-masivos';
    select!.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(localStorage.getItem('equipo_seleccionado')).toBe('canales-masivos');
    expect(compiled.querySelector('.brand-sub')?.textContent).toContain('Canales Masivos');
  });
  it('muestra la pestaña Agrupadores solo en Suscripción', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const app = fixture.componentInstance;
    const rutas = () => app.enlaces().map((e) => e.ruta as string);
    expect(rutas()).toContain('/agrupadores');
    app.confirmarEquipoInicial('canales-masivos');
    expect(rutas()).not.toContain('/agrupadores');
  });

  describe('diálogo inicial de equipo', () => {
    it('se muestra al cargar, preselecciona el equipo guardado y bloquea la app', async () => {
      localStorage.setItem('equipo_seleccionado', 'canal-digital-venta');
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      const dialogo = el.querySelector('[role="dialog"]');
      expect(dialogo?.getAttribute('aria-modal')).toBe('true');
      expect(el.querySelectorAll('input[name="equipo-inicial"]').length).toBe(3);
      expect(
        el.querySelector<HTMLInputElement>('#equipo-inicial-canal-digital-venta')!.checked,
      ).toBe(true);
      expect(el.querySelector('.app-container')?.hasAttribute('inert')).toBe(true);
    });

    it('Escape no lo cierra y Continuar aplica el equipo y lo cierra', async () => {
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      el.querySelector('[role="dialog"]')!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      await fixture.whenStable();
      expect(el.querySelector('[role="dialog"]')).toBeTruthy();

      const radio = el.querySelector<HTMLInputElement>('#equipo-inicial-canales-masivos')!;
      radio.checked = true;
      radio.dispatchEvent(new Event('change'));
      el.querySelector<HTMLButtonElement>('.selector-continuar')!.click();
      await fixture.whenStable();

      expect(el.querySelector('[role="dialog"]')).toBeNull();
      expect(el.querySelector('.app-container')?.hasAttribute('inert')).toBe(false);
      expect(localStorage.getItem('equipo_seleccionado')).toBe('canales-masivos');
      expect(el.querySelector('.brand-sub')?.textContent).toContain('Canales Masivos');
    });
  });

  describe('borrado de datos locales', () => {
    it('pide confirmación y borra solo tras confirmar', async () => {
      localStorage.setItem('incidentes_historial', '[]');
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();
      const app = fixture.componentInstance;

      app.abrirConfirmarBorrado();
      app.cancelarBorrado();
      expect(localStorage.getItem('incidentes_historial')).toBe('[]');

      app.abrirConfirmarBorrado();
      app.confirmarBorrado();
      expect(localStorage.getItem('incidentes_historial')).toBeNull();
      expect(app.confirmarBorradoAbierto()).toBe(false);
    });
  });
});
