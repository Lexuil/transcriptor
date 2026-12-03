import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { getListedRate } from './pricing.ts';
import { gatewayTranscriber, mockTranscriber } from './transcribe.ts';

const mock = process.env.TRANSCRIBE_MOCK === '1';
const configured = mock || Boolean(process.env.AI_GATEWAY_API_KEY);
const maxUploadMb = Number(process.env.MAX_UPLOAD_MB) || 100;
const port = Number(process.env.PORT) || 8787;

const app = createApp({ transcriber: mock ? mockTranscriber : gatewayTranscriber, configured, mock, maxUploadMb, getRate: getListedRate });

app.use('/assets/*', async (c, next) => {
  await next();
  if (c.res.ok) c.header('Cache-Control', 'public, max-age=31536000, immutable');
});
app.use('*', serveStatic({ root: './dist/client' }));

if (!configured) console.warn('Falta AI_GATEWAY_API_KEY: la web funciona, pero no podrá transcribir.');
if (mock) console.warn('Modo simulado: siempre se devuelve la transcripción de ejemplo.');

const server = serve({ fetch: app.fetch, port }, () => console.log(`Transcriptor en http://localhost:${port}`));

// Las subidas lentas pueden superar los 5 minutos que Node permite por petición
if ('requestTimeout' in server) server.requestTimeout = 30 * 60_000;

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 10_000).unref(); });
