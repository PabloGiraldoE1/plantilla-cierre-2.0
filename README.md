# 🎯 Plantilla de Gestión de Incidentes

<div align="center">

![Angular](https://img.shields.io/badge/Angular-21-red?style=for-the-badge&logo=angular)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?style=for-the-badge&logo=typescript)
![SCSS](https://img.shields.io/badge/SCSS-Styles-pink?style=for-the-badge&logo=sass)

**Aplicación web para registrar y cerrar incidentes de soporte, generar textos de cierre y redactar historias Raizales.**

</div>

---

## ✨ Características

- 📝 **Plantilla de Cierre** – igual para los tres equipos: Descripción de la Solución, confirmación de operatividad (Sí/No) y nombre opcional; genera el texto de cierre listo para copiar.
- 📋 **Lista de raizales** (Plataforma Suscripcion) – panel de consulta con buscador; un clic copia el número y recuerda colocar la raizal en el campo Raizal de BMC junto con el External Ticket.
- 👥 **Selector de equipo** – Plataforma Suscripcion, Canales Masivos y Canal Digital Venta; cada equipo tiene su propio historial y raizales propias.
- 🧩 **Raizales** – formulario técnico que genera la historia INVEST/Gherkin con Claude (Haiku 5.5) y la divide en **Descripción** y **Criterios de Aceptación**, cada una con su botón de copiar.
- 📚 **Historial** – guarda cierres con un nombre opcional (editable desde la tabla) y muestra el total de registros; busca por nombre, fecha y campos visibles sin distinguir mayúsculas ni tildes.
- 🗂️ **Agrupadores** – catálogo por categoría y generador de *External Ticket* (pestaña de Plataforma Suscripcion; Canales Masivos los elige en la plantilla).
- 🔎 **Búsqueda** – filtro de raizales y agrupadores mientras escribes.
- 🌗 **Tema claro / oscuro / sistema** – la preferencia se guarda en el navegador.
- ♿ **Accesible** – pensado para cumplir WCAG AA y pasar axe-core.

## 🧭 Rutas

| Ruta                 | Pantalla                                 |
| -------------------- | ---------------------------------------- |
| `/formulario`        | Plantilla de Cierre (ruta por defecto)   |
| `/plantilla-tecnica` | Raizales                                 |
| `/historial`         | Historial                                |
| `/agrupadores`       | Agrupadores y generador de External Ticket |

La app usa *hash routing* (`withHashLocation()`), compatible con GitHub Pages.

## 🚀 Inicio rápido

### Requisitos

- Node.js y npm (el proyecto usa `packageManager: npm@11.6.2`).

### Instalación y ejecución

```powershell
npm install
npm start          # ng serve -> http://localhost:4200
```

### Compilar

```powershell
npm run build                          # build por defecto (producción)
ng build --configuration development   # build de desarrollo
```

Salida: `dist/incidentes-angular/browser`.

### Tests

```powershell
npm test           # ng test (Vitest + jsdom)
```

Specs actuales: `services/claude.spec.ts`, `services/equipo.spec.ts`, `services/incidente.spec.ts`, `components/plantilla-tecnica/texto-historia.spec.ts` y los de `components/formulario-incidente/` (plantilla, nombre del registro y panel de raizales), entre otros.

## ⚙️ Configuración

### Raizales (Claude)

`claudeProxyUrl` apunta a la ruta `/claude` del Worker. La clave de Anthropic vive **solo en el Worker**; no hay campo de clave en ningún `environment`.

En desarrollo, `ng serve` usa `src/environments/environment.development.ts` (`http://localhost:8787/claude`).

## ☁️ Proxy (Cloudflare Worker)

> **Nota:** la carpeta `proxy-groq/` y el Worker `plantilla-cierre-groq` conservan ese nombre por historia (evita un redeploy y mantiene estable la URL de producción). Hoy **solo contienen el proxy de Claude**: ya no hay nada de Groq.

`proxy-groq/worker.js` expone una sola ruta (cualquier otra responde 404):

| Método y ruta | Uso                                  | Secreto requerido  |
| ------------- | ------------------------------------ | ------------------ |
| `POST /claude`| Historia Raizales (Claude Haiku 5.5) | `ANTHROPIC_API_KEY`|

### Desarrollo local del proxy

```powershell
cd proxy-groq
npm install
# Crear .dev.vars a partir de .dev.vars.example y completar las claves
npm run dev        # http://localhost:8787
```

### Publicar el proxy

```powershell
cd proxy-groq
npx wrangler secret put ANTHROPIC_API_KEY
npm run deploy
```

## 🌐 Desplegar en GitHub Pages

```powershell
# 1. Compilar
npm run build

# 2. Publicar (simular primero con -DryRun; no publica nada)
.\deploy-github-pages.ps1 -DryRun
.\deploy-github-pages.ps1
```

El script exige estar en `main` sin cambios sin commit en `src/`, usa un `git worktree` temporal desde `origin/gh-pages` (no toca tu carpeta de trabajo ni archivos ignorados como `.dev.vars`) y publica sin `--force`. Si no existe `dist/incidentes-angular/browser`, compila con `--base-href /plantilla-cierre-2.0/`.

## 💾 Datos guardados en el navegador

Todo se guarda en `localStorage`; no hay backend propio.

| Clave                   | Contenido                                                     |
| ----------------------- | ------------------------------------------------------------- |
| `incidentes_historial`  | Cierres guardados (`Incidente[]`)                             |
| `plantillas_tecnicas`   | Plantillas Raizales guardadas (`PlantillaTecnica[]`)          |
| `raizales_custom_cache` | Raizales añadidos por el usuario (`HURaizal[]`)               |
| `tema_preferido`        | `light` \| `dark` \| `system`                                 |

Las imágenes de Raizales no se guardan: se redimensionan en el navegador y se envían solo para la generación.

## 📂 Estructura del proyecto

```
plantilla-cierre-2.0/
├── src/
│   ├── app/
│   │   ├── components/
│   │   │   ├── formulario-incidente/   # Plantilla de Cierre
│   │   │   ├── plantilla-tecnica/      # Raizales (historia INVEST/Gherkin)
│   │   │   ├── historial-incidentes/   # Historial y búsqueda
│   │   │   ├── lista-agrupadores/      # Agrupadores y External Ticket
│   │   │   └── icon/                   # Iconos SVG (<app-icon>)
│   │   ├── services/
│   │   │   ├── incidente.ts            # Catálogo y lógica de agrupadores
│   │   │   ├── storage.ts              # Persistencia de cierres y plantillas
│   │   │   ├── backend-api.ts          # Raizales (predefinidos + personalizados)
│   │   │   ├── equipo.ts               # Equipo activo (catálogos y claves de almacenamiento)
│   │   │   ├── claude.ts               # Cliente de historia Raizales
│   │   │   ├── incidente-compartido.ts # Estado entre rutas
│   │   │   └── theme.ts                # Tema claro/oscuro
│   │   └── models/                     # Interfaces Incidente y PlantillaTecnica
│   ├── environments/                   # Claves/URLs (environment.ts y development)
│   └── styles.scss                     # Tokens de color, espaciado y tipografía
├── proxy-groq/                         # Cloudflare Worker (proxy de Claude)
├── AGENTS.md                           # Guía de desarrollo para asistentes IA
└── deploy-github-pages.ps1             # Despliegue seguro a GitHub Pages (-DryRun disponible)
```

## 🛠️ Tecnologías

| Tecnología        | Versión | Uso                              |
| ----------------- | ------- | -------------------------------- |
| Angular           | 21      | Framework principal              |
| TypeScript        | 5.9     | Lenguaje                         |
| SCSS              | -       | Estilos y tokens de tema         |
| Reactive Forms    | -       | Formularios                      |
| Vitest            | 4       | Tests unitarios                  |
| localStorage      | -       | Persistencia                     |
| Cloudflare Worker | -       | Proxy de IA (Claude)             |

## 🔒 Seguridad

- **Secretos:** la clave de Anthropic se carga solo con `npx wrangler secret put ANTHROPIC_API_KEY`. Nunca la guardes en el repositorio; `.dev.vars` y `.env*` están en `.gitignore` (solo se versionan los `*.example`).
- **Datos locales:** el historial y las plantillas viven en `localStorage` **sin cifrar**; cualquiera con acceso al navegador del equipo puede leerlos. No guardes datos sensibles de clientes.
- **Rate limiting:** el Worker limita las peticiones por cliente para evitar abuso y gasto de la clave.
- **Orden de despliegue:** primero el Worker (`npm run deploy` en `proxy-groq/`) y después el front (`deploy-github-pages.ps1`), para que el front nunca apunte a un Worker desactualizado.

## 🛟 Solución de problemas

### La aplicación no carga o faltan dependencias

```powershell
Remove-Item -Recurse -Force node_modules
npm install
```

### Errores al compilar

```powershell
Remove-Item -Recurse -Force .angular
npm run build
```

### Raizales (IA) no responde

- Revisa que `claudeProxyUrl` apunte al Worker desplegado (o a `localhost:8787` en desarrollo).
- Revisa que los secretos del Worker estén cargados (`ANTHROPIC_API_KEY`).

## 🤝 Contribuir

1. Crea una rama: `git checkout -b feature/mejora`
2. Haz tus cambios y ejecuta `npx prettier --write .` (configurado en `package.json`)
3. Commit: `git commit -m "feat: descripción del cambio"`
4. Push y abre un Pull Request

## 📝 Historial de cambios

El historial completo está en `git log`. Cambios recientes:

- Raizales: historia generada por Claude, división en Descripción y Criterios de Aceptación, campos Incidentes y Solución Puntual.
- Agrupadores: restricción de `PeriodStart` a Cotizador Autos y nuevo proceso Modificaciones.
- Mejora con IA de la solución vía Cloudflare Worker.

## 📄 Licencia

Uso interno. Todos los derechos reservados.

---

<div align="center">

[Reportar bug](../../issues) · [Solicitar función](../../issues)

</div>
