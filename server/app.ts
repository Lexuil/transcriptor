import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { stream } from 'hono/streaming';
import { z } from 'zod';
import { hasAudioExtension, type ErrorCode, type HealthResponse, type PricingResponse, type TranscribeEvent } from '../shared/api.ts';
import { MAX_SPEAKERS } from '../shared/options.ts';
import { toErrorCode, type Transcriber } from './transcribe.ts';

const optionsSchema = z.object({
  numSpeakers: z.number().int().min(1).max(MAX_SPEAKERS).optional(),
  threshold: z.number().min(0.1).max(0.4).optional(),
  languageCode: z.string().regex(/^[a-z]{2,3}$/).optional(),
  tagAudioEvents: z.boolean().optional(),
});

function parseOptions(raw: unknown) {
  try {
    return optionsSchema.safeParse(JSON.parse(typeof raw === 'string' ? raw : '{}')).data;
  } catch {
    return undefined;
  }
}

type Config = { transcriber: Transcriber; configured: boolean; mock: boolean; maxUploadMb: number; heartbeatMs?: number; getRate?: () => Promise<number | null> };

export function createApp({ transcriber, configured, mock, maxUploadMb, heartbeatMs = 10_000, getRate = async () => null }: Config) {
  const app = new Hono();
  const maxBytes = maxUploadMb * 1024 * 1024;
  const fail = (code: ErrorCode) => ({ type: 'error', code }) satisfies TranscribeEvent;

  app.get('/api/health', (c) => c.json({ ok: true, configured, mock, maxUploadMb } satisfies HealthResponse));

  app.get('/api/pricing', async (c) => c.json({ ratePerSecond: await getRate() } satisfies PricingResponse));

  app.post(
    '/api/transcribe',
    // Margen para las cabeceras multipart; el tamaño exacto del audio se comprueba después
    bodyLimit({ maxSize: maxBytes + 64 * 1024, onError: (c) => c.json(fail('too_large'), 413) }),
    async (c) => {
      if (!configured) return c.json(fail('not_configured'), 503);

      const body = await c.req.parseBody().catch(() => null);
      const file = body?.audio;
      if (!(file instanceof File) || file.size === 0 || !hasAudioExtension(file.name)) return c.json(fail('invalid_file'), 400);
      if (file.size > maxBytes) return c.json(fail('too_large'), 413);
      const options = parseOptions(body?.options);
      if (!options) return c.json(fail('invalid_options'), 400);

      const audio = new Uint8Array(await file.arrayBuffer());
      const abort = new AbortController();

      c.header('Content-Type', 'application/x-ndjson; charset=utf-8');
      c.header('Cache-Control', 'no-store');
      c.header('X-Accel-Buffering', 'no'); // nginx: no retener los latidos

      return stream(c, async (s) => {
        const send = (event: TranscribeEvent) => s.write(`${JSON.stringify(event)}\n`);
        s.onAbort(() => abort.abort());

        // La respuesta tarda minutos; los latidos evitan que un proxy cierre la conexión por inactividad
        await send({ type: 'heartbeat' });
        const timer = setInterval(() => void send({ type: 'heartbeat' }), heartbeatMs);
        try {
          await send({ type: 'result', transcript: await transcriber(audio, options, abort.signal) });
        } catch (error) {
          if (abort.signal.aborted) return;
          const code = toErrorCode(error);
          // Sin nombre de archivo ni contenido
          const { name, statusCode, message } = error as { name?: string; statusCode?: number; message?: string };
          console.error('Transcripción fallida', { code, name, statusCode, message });
          await send(fail(code));
        } finally {
          clearInterval(timer);
        }
      });
    },
  );

  app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));
  return app;
}
