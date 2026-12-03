import { NoTranscriptGeneratedError } from 'ai';
import { describe, expect, test, vi } from 'vitest';
import type { TranscribeEvent, TranscriptPayload } from '../shared/api.ts';
import { createApp } from '../server/app.ts';
import { toErrorCode, type Transcriber } from '../server/transcribe.ts';

const transcript: TranscriptPayload = { id: '1', text: 'Hola', words: null, language: 'spa', durationInSeconds: 1, cost: 0.01, mock: false };

const setup = (transcriber: Transcriber = async () => transcript, config = {}) =>
  createApp({ transcriber, configured: true, mock: false, maxUploadMb: 1, ...config });

function form({ name = 'a.mp3', size = 10, options }: { name?: string; size?: number; options?: string } = {}) {
  const body = new FormData();
  body.set('audio', new File([new Uint8Array(size)], name));
  if (options !== undefined) body.set('options', options);
  return { method: 'POST', body };
}

const events = async (res: Response) => (await res.text()).trim().split('\n').map((l) => JSON.parse(l) as TranscribeEvent);

describe('POST /api/transcribe', () => {
  test('devuelve el resultado y pasa las opciones', async () => {
    const transcriber = vi.fn<Transcriber>(async () => transcript);
    const res = await setup(transcriber).request('/api/transcribe', form({ options: '{"numSpeakers":2,"languageCode":"es"}' }));
    expect(res.status).toBe(200);
    expect((await events(res)).at(-1)).toEqual({ type: 'result', transcript });
    expect(transcriber.mock.calls[0][1]).toEqual({ numSpeakers: 2, languageCode: 'es' });
  });

  test('envía latidos mientras espera', async () => {
    const slow: Transcriber = () => new Promise((r) => setTimeout(() => r(transcript), 80));
    const all = await events(await setup(slow, { heartbeatMs: 10 }).request('/api/transcribe', form()));
    expect(all.filter((e) => e.type === 'heartbeat').length).toBeGreaterThan(2);
  });

  test.each([
    ['extensión no admitida', form({ name: 'a.pdf' }), 400, 'invalid_file'],
    ['archivo vacío', form({ size: 0 }), 400, 'invalid_file'],
    ['sin archivo', { method: 'POST', body: new FormData() }, 400, 'invalid_file'],
    ['demasiado grande', form({ size: 1024 * 1024 + 1 }), 413, 'too_large'],
    ['muy por encima del límite', form({ size: 3 * 1024 * 1024 }), 413, 'too_large'],
    ['opciones fuera de rango', form({ options: '{"numSpeakers":99}' }), 400, 'invalid_options'],
    ['opciones que no son JSON', form({ options: '{' }), 400, 'invalid_options'],
  ])('rechaza: %s', async (_name, init, status, code) => {
    const transcriber = vi.fn<Transcriber>();
    const res = await setup(transcriber).request('/api/transcribe', init);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ type: 'error', code });
    expect(transcriber).not.toHaveBeenCalled();
  });

  test('sin key configurada', async () => {
    const res = await setup(undefined, { configured: false }).request('/api/transcribe', form());
    expect(res.status).toBe(503);
  });

  test('un error del proveedor llega como evento, sin detalles internos', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await setup(async () => { throw Object.assign(new Error('secreto'), { statusCode: 429 }); }).request('/api/transcribe', form());
    expect((await events(res)).at(-1)).toEqual({ type: 'error', code: 'rate_limit' });
    log.mockRestore();
  });

  test('cancelar aborta la petición al proveedor', async () => {
    let signal: AbortSignal | undefined;
    const res = await setup((_a, _o, s) => { signal = s; return new Promise((_, reject) => s.addEventListener('abort', () => reject(s.reason))); }).request('/api/transcribe', form());
    const reader = res.body!.getReader();
    await reader.read();
    await reader.cancel();
    await vi.waitFor(() => expect(signal?.aborted).toBe(true));
  });
});

test('GET /api/pricing', async () => {
  expect(await (await setup(undefined, { getRate: async () => 0.5 }).request('/api/pricing')).json()).toEqual({ ratePerSecond: 0.5 });
});

test('toErrorCode', () => {
  expect(toErrorCode(new NoTranscriptGeneratedError({ responses: [] }))).toBe('no_speech');
  expect(toErrorCode(new DOMException('', 'TimeoutError'))).toBe('timeout');
  expect(toErrorCode({ statusCode: 401 })).toBe('auth');
  expect(toErrorCode({ statusCode: 402 })).toBe('credits');
  expect(toErrorCode(new Error('x'))).toBe('provider');
});
