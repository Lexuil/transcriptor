# Transcriptor

App web para que personas sin conocimiento técnico transcriban una grabación, identifiquen a quienes hablan, corrijan el texto y lo descarguen. Vite + React + shadcn en el cliente; un servidor Hono pequeño que guarda la clave y llama a ElevenLabs Scribe v2 por Vercel AI Gateway (AI SDK).

## Comandos

| Comando | Uso |
|---|---|
| `npm run dev` | Web (5173) y API (8787). Lee `.env` |
| `npm run dev:mock` | Igual, con la respuesta de `samples/audio.raw.json`: sin clave ni costo |
| `npm run typecheck` / `npm test` | Tipos / tests unitarios y de API (Vitest) |
| `npm run test:e2e` | Recorrido en navegador (Playwright, modo simulado). Capturas en `test-results/shots/` |
| `npm run build` / `npm start` | Producción: un solo proceso sirve la web y la API |
| `npm run guion -- audio.mp3` | CLI original. Llama a la API real y **tiene costo** |

Antes de terminar un cambio: `typecheck`, `test` y, si toca la interfaz, `test:e2e` y mirar las capturas.

## Estructura

- `shared/`: lógica pura y contrato cliente-servidor (`guion.ts`, `options.ts`, `cost.ts`, `api.ts`). Sin dependencias de Node ni del navegador.
- `server/`: `app.ts` (rutas), `transcribe.ts` (proveedor, modo simulado, errores), `index.ts` (arranque).
- `src/features/`: una carpeta por pantalla. `src/lib/`: datos, exportación y utilidades. `src/components/ui/`: shadcn (base Radix, estilo nova), con controles algo más altos que los originales.
- `samples/`: audio y respuesta de ejemplo. No se versiona; sin ella se omiten la regresión y los e2e.

## Reglas

- `AI_GATEWAY_API_KEY` solo se usa en `server/` y el CLI. Nunca en `src/` ni en variables `VITE_*`.
- El audio no se guarda: en el servidor vive en memoria durante la petición; en el navegador, mientras la pestaña esté abierta. No registrar nombres de archivo ni contenido en logs.
- La app no gestiona login; el acceso se controla fuera.
- Interfaz en español, con lenguaje cotidiano. Cada error dice qué pasó y qué hacer (`src/lib/errors.ts`).
- Colores mediante tokens de `src/index.css`. El color de una voz nunca es la única señal: siempre va con su nombre.
- Dependencias del cliente en `devDependencies`: Vite las empaqueta y la imagen Docker solo instala las del servidor.

## Particularidades

- `numSpeakers` es un **máximo**. `diarizationThreshold` se ignora si se envía `numSpeakers`.
- Las palabras con hablante llegan en `providerMetadata.elevenlabs.words`. Pueden faltar: entonces `words` es `null` y se muestra el texto plano.
- Los nombres escritos antes de transcribir se asignan por orden de aparición, que puede no coincidir. Por eso el resultado pide confirmarlos.
- El costo llega como texto en `providerMetadata.gateway.cost`. Si falta es `null` ("No disponible"), nunca 0. El total se guarda aparte del historial y solo cubre ese navegador.
- El costo aproximado usa lo cobrado en la última transcripción real del navegador y, si no hay, la tarifa publicada (`GET /api/pricing`, desde la lista pública de modelos). Una ejecución real costó la mitad de la tarifa publicada (0,11 frente a 0,22 USD/h).
- Seguimiento del audio (`use-follow.ts`): se desplaza solo mientras el turno activo esté a la vista. No usar `scroll-padding` en la página: al enfocar la barra fija, el navegador la desplaza.
- Si cambia el uso de una pantalla, actualizar también la ayuda (`src/features/help/help-sheet.tsx`).
- `POST /api/transcribe` responde NDJSON con latidos para que los proxies no corten la espera. Los errores posteriores al inicio llegan como evento, con estado HTTP 200.
- `docker-compose.yml`: la app usa `network_mode: service:netbird` y solo es accesible por NetBird (Reverse Proxy al puerto 8787 del peer). No le añadas `ports` ni `networks`. El volumen `netbird-state` guarda la identidad del peer: no lo elimines al redesplegar.
- `maxRetries: 0` a propósito: cada reintento puede cobrarse.
- `fetch` y `Agent` deben importarse ambos de `undici`; el `fetch` global corta a los 5 minutos.
- No se conoce el límite de tamaño del gateway. Solo está comprobado un archivo de 15 MB; `MAX_UPLOAD_MB` es 100 por defecto.

## Skills

En `.agents/skills/` (enlazadas desde `.claude/skills/`, versiones en `skills-lock.json`):

- `ai-sdk`: antes de tocar código del AI SDK. Consultar `node_modules/ai/docs`, no la memoria.
- `shadcn`: al añadir o modificar componentes.
- `frontend-design`: decisiones visuales.
- `web-design-guidelines`: revisión de UX y accesibilidad.
- `vercel-react-best-practices`: rendimiento en React (ignorar lo específico de Next.js).
