# Ajustes en la pestaña Raizales: resumen de la sesión (26-nov-2026)

Origen: PDF `ajustes/…AJUSTES_EN_LA_PLANTILLA_-_RAIZALES.pdf`.
Estado final: **en producción**.

- Commit `7aff000` en `main`.
- Commit `a3c5e50` en `gh-pages`.
- Worker de Cloudflare desplegado.

Sitio: https://pablogiraldoe1.github.io/plantilla-cierre-2.0/#/plantilla-tecnica

---

## 1. Qué pedía el PDF y cómo quedó

| Pedido | Resultado |
|---|---|
| Dejar solo los campos Aplicación Afectada, Título Raizal y Contexto Técnico | Se quitaron PO, Código de Incidentes, Incidentes por Mes, Impacto Negocio, Solución Puntual, Afecta Canal Asesor, Requiere Barrido y Descripción del Error |
| Título Raizal con formato `{Aplicación} - {Descripción breve}` | El prefijo `"<app> - "` se pone solo al escribir la aplicación. Un validador exige ese formato |
| "Contexto Técnico" pasa a "Contexto técnico del error" | Renombrado. Máximo 6000 caracteres |
| Campo para adjuntar imágenes del análisis | Hasta 4 imágenes PNG/JPG/WebP (máx. 10 MB cada una). El navegador las reduce a 1568 px en JPEG y las envía a Claude. No se guardan en localStorage |
| Límite de 200 caracteres en Aplicación y Título | `maxlength=200` con contador visible. El lector de pantalla avisa cuando quedan 20 o menos |
| Generar la historia con INVEST y Gherkin usando Claude Haiku 5.5 | "Generar Texto" llama a Claude Haiku 5.5 (`claude-haiku-5-5`) a través del Worker. Devuelve Título, Yo como / Quiero / Cómo / Para, 3 escenarios Dado/Cuando/Entonces, 3 casos de prueba Gherkin (1 positivo y 2 complementarios) y la validación INVEST |
| Aprovechar mejor el espacio | Aplicación y Título van en una fila. El panel "Texto Generado" queda fijo (sticky) a la derecha. En móvil todo va en una columna |
| Validar y corregir errores de la plantilla | El portapapeles ya no falla sin avisar y el temporizador del aviso ya no se encima. Los avisos de error y de éxito tienen iconos distintos. "Limpiar" también borra las imágenes. El componente se migró a signals, `inject()` y `OnPush` |
| Agregar raizales nuevas sin borrar las existentes | Ver sección 2 |

Si Claude falla o no responde, la pestaña genera una **plantilla base local** y muestra un aviso. Nunca se bloquea.

## 2. Raizales agregadas al catálogo

Están en `src/app/services/backend-api.ts`, arreglo `raizalesPredefinidas`.

- **Agregadas (10):** 1339689, 1338172, 1325346, 1318488, 1310765, 1303121, 1284740, 695741, 777966, 973637.
- **Ya existían y no se tocaron (7):** 744418, 692563, 1264278, 1262041, 1254134, 1246304, 879138.

## 3. Cómo funciona la IA (arquitectura)

```
Navegador (GitHub Pages)
  └─ ClaudeService ── POST /claude ──▶ Cloudflare Worker (proxy-groq/worker.js)
                                          └─ @anthropic-ai/sdk ──▶ API de Anthropic (claude-haiku-5-5)
  └─ GroqService ──── POST /  ───────▶ mismo Worker ──▶ Groq (mejora del texto en la pestaña Cierre)
```

- La **clave de Anthropic vive solo en el Worker** como secreto `ANTHROPIC_API_KEY`. Nunca viaja en el código publicado.
- El Worker fija el modelo (el navegador no puede elegirlo) y valida la entrada: textos de hasta 200/200/6000 caracteres y máximo 4 imágenes. También restringe el origen a `ORIGENES_PERMITIDOS` (el sitio de GitHub Pages y localhost).
- El system prompt con las instrucciones de Líder Técnico, INVEST y Gherkin está en `proxy-groq/worker.js` (`INSTRUCCIONES`). Si quieres cambiar el formato de la historia, edítalo ahí y vuelve a desplegar el Worker.

### Archivos clave

| Archivo | Qué hace |
|---|---|
| `src/app/components/plantilla-tecnica/*` | Pestaña Raizales (formulario, imágenes, texto generado) |
| `src/app/services/claude.ts` (+ `.spec.ts`) | Llama al Worker y traduce los errores a mensajes en español |
| `src/app/models/plantilla-tecnica.ts` | `{ id?, fecha?, aplicacionAfectada, tituloRaizal, contextoTecnico }` |
| `src/environments/environment.ts` | `claudeProxyUrl` de producción (`…workers.dev/claude`) |
| `src/environments/environment.development.ts` | `claudeProxyUrl` local (`http://localhost:8787/claude`), que se usa con `npm start` |
| `proxy-groq/worker.js` | Rutas `/claude` (Anthropic) y `/` (Groq) |
| `proxy-groq/package.json` | `@anthropic-ai/sdk` 1.14.0 y `wrangler` 4.168.0. Scripts `dev` y `deploy` |
| `proxy-groq/.dev.vars` | Clave local para desarrollo. **Está en `.gitignore` y no se sube** |

## 4. Limpieza del proyecto

Todo se puede recuperar desde git.

- **Carpetas:** `.agents/` (copia de `.claude/skills`) y `.windsurf/`.
- **SSR sin uso:** `src/server.ts`, `src/main.server.ts`, `app.config.server.ts` y `app.routes.server.ts`. El deploy solo publica la carpeta `browser/`.
- **Dependencias:** `express`, `@types/express`, `@angular/ssr`, `@angular/platform-server`, `angular-cli-ghpages` y el script `serve:ssr`.
- **Código muerto:**
  - `Storage.exportarJSON` y `Storage.exportarCSV`.
  - `ThemeService.establecer`.
  - Historial de tickets externos en `BackendApiService`: `obtenerHistorialTickets`, `guardarExternalTicket` y `validarDescripcionOtro`, más la interfaz `ExternalTicketHistorial` y la clave `external_tickets_cache`.
  - `IncidenteService.aplicativos` y `IncidenteService.procesos`.
  - Los iconos `copy` e `image`.
- **Documentación:** README y AGENTS.md corregidos (enlaces a documentos que no existían, GitHub Actions inexistente, nombre del script de deploy, versión de Angular).
- **`.gitignore`:** ahora ignora `/ajustes/`, `/proxy-groq/.dev.vars`, `/proxy-groq/node_modules` y `/proxy-groq/.wrangler`.

Verificación antes de subir: build de desarrollo y de producción en verde, y 18/18 tests.

## 5. Comandos útiles

Node.js LTS quedó instalado en `C:\Program Files\nodejs`. Si una terminal vieja no reconoce `node`, ábrela de nuevo.

### Desarrollo local

```powershell
# Terminal 1: app en http://localhost:4200
cd D:\repositorios\plantilla-cierre-2.0
npm start

# Terminal 2: Worker local en http://localhost:8787 (lee proxy-groq\.dev.vars)
cd D:\repositorios\plantilla-cierre-2.0\proxy-groq
npm run dev
```

Los tests se corren desde PowerShell y con **D mayúscula** en la ruta. Con `d:` en minúscula, Vitest falla con "failed to find the runner".

```powershell
cd D:\repositorios\plantilla-cierre-2.0
npx ng test --watch=false
```

### Producción

```powershell
# 1. Worker (solo si cambió worker.js o la clave)
cd D:\repositorios\plantilla-cierre-2.0\proxy-groq
npx wrangler secret put ANTHROPIC_API_KEY   # pega la clave cuando la pida
npm run deploy

# 2. App
cd D:\repositorios\plantilla-cierre-2.0
npm run build
```

> **Cuidado con `deploy-github-pages.ps1`:** cambia a la rama `gh-pages` dentro de la carpeta del proyecto y borra todo lo que no sea `.git`, `dist` o `node_modules`. Eso incluye archivos no versionados como `ajustes/`, `.resource/` y `proxy-groq/.dev.vars`, que se perderían. En esta sesión se publicó con un **git worktree temporal** para no tocar la carpeta:

```bash
# Git Bash, desde la raíz del proyecto, después de npm run build
W=/tmp/ghp
git fetch origin gh-pages
git worktree add -f "$W" origin/gh-pages
cd "$W" && git switch -C gh-pages-deploy
git rm -rq --ignore-unmatch .
cp -r /d/repositorios/plantilla-cierre-2.0/dist/incidentes-angular/browser/. .
touch .nojekyll
git add -A && git commit -m "Deploy: $(date '+%Y-%m-%d %H:%M:%S')"
git push origin HEAD:gh-pages
cd /d/repositorios/plantilla-cierre-2.0
git worktree remove --force "$W" && git branch -D gh-pages-deploy
```

### Lecciones del despliegue

- `wrangler` pide `npx wrangler login` la primera vez, que abre el navegador para autorizar en Cloudflare.
- Si subes el secreto pasándolo por tubería desde **PowerShell 5.1**, se le agregan caracteres invisibles y Anthropic responde "clave rechazada". Pégalo cuando `wrangler secret put` lo pida, o envíalo desde Git Bash con `printf '%s' "$K" | npx wrangler secret put ANTHROPIC_API_KEY`.
- En este equipo no hay identidad de git configurada. Los commits se firmaron con `git -c user.name=… -c user.email=…` usando la identidad de los commits anteriores (`JuanPGE123`).

## 6. Pendientes

1. **Rotar la clave de Anthropic, urgente.** La clave actual quedó escrita en el chat. Pasos:
   1. Crea una nueva en console.anthropic.com → API Keys.
   2. Borra la actual.
   3. Corre `npx wrangler secret put ANTHROPIC_API_KEY` en `proxy-groq/`.
   4. Actualiza `proxy-groq/.dev.vars`.

   La clave que aparecía en el PDF nunca funcionó; ya se retiró de este documento.
2. **Poner un tope de gasto mensual** en la consola de Anthropic.
3. **Reescribir `deploy-github-pages.ps1`** para que use el worktree temporal descrito arriba.
4. **Raizales personalizadas en la pestaña Cierre:** nada las guarda. `crearRaizalCustom` no tiene quién la llame. Es de otra pestaña y no se tocó.
5. **Opcional:** quitar `@types/node` y `"types": ["node"]` de `tsconfig.app.json`, que ya no se usan sin SSR.
6. **Opcional:** correr axe-core en el navegador sobre la nueva pestaña Raizales. Solo se revisó leyendo el código.
