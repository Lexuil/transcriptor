import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { createGateway } from '@ai-sdk/gateway';
import { NoTranscriptGeneratedError, transcribe } from 'ai';
import { Agent, fetch as undiciFetch } from 'undici';
import type { ErrorCode, TranscriptPayload } from '../shared/api.ts';
import { extractCost } from '../shared/cost.ts';
import { extractWords } from '../shared/guion.ts';
import { buildElevenLabsOptions, MODEL_ID, type TranscribeOptions } from '../shared/options.ts';

export type Transcriber = (audio: Uint8Array, options: TranscribeOptions, signal: AbortSignal) => Promise<TranscriptPayload>;

const TIMEOUT_MS = 30 * 60_000;

// fetch corta por defecto a los 5 minutos sin cabeceras, y un audio largo puede tardar más.
// fetch y Agent deben salir del mismo paquete: mezclar versiones de undici falla.
const dispatcher = new Agent({ headersTimeout: TIMEOUT_MS, bodyTimeout: TIMEOUT_MS });
const longFetch = ((url: string, init: object) => undiciFetch(url, { ...init, dispatcher })) as unknown as typeof fetch;

function toPayload(result: { text: string; language?: string; durationInSeconds?: number; providerMetadata?: unknown }, mock: boolean): TranscriptPayload {
  return {
    id: randomUUID(),
    text: result.text,
    words: extractWords(result) ?? null,
    language: result.language ?? null,
    durationInSeconds: result.durationInSeconds ?? null,
    cost: mock ? null : extractCost(result.providerMetadata),
    mock,
  };
}

export const gatewayTranscriber: Transcriber = async (audio, options, signal) => {
  const gateway = createGateway({ fetch: longFetch });
  const result = await transcribe({
    model: gateway.transcription(MODEL_ID),
    audio,
    providerOptions: { elevenlabs: buildElevenLabsOptions(options) },
    // Cada reintento podría cobrarse: lo decide el usuario
    maxRetries: 0,
    abortSignal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  });
  return toPayload(result, false);
};

// Solo desarrollo: respuesta guardada, sin key ni costo
export const mockTranscriber: Transcriber = async (_audio, _options, signal) => {
  await delay(Number(process.env.TRANSCRIBE_MOCK_DELAY_MS ?? 2500), undefined, { signal });
  return toPayload(JSON.parse(await readFile('samples/audio.raw.json', 'utf8')), true);
};

export function toErrorCode(error: unknown): ErrorCode {
  if (NoTranscriptGeneratedError.isInstance(error)) return 'no_speech';
  const { name, statusCode } = (error ?? {}) as { name?: string; statusCode?: number };
  if (name === 'TimeoutError' || name === 'GatewayTimeoutError' || statusCode === 408 || statusCode === 504) return 'timeout';
  if (statusCode === 401 || statusCode === 403) return 'auth';
  if (statusCode === 402) return 'credits';
  if (statusCode === 413) return 'too_large';
  if (statusCode === 429) return 'rate_limit';
  if (statusCode === 400 || statusCode === 422) return 'rejected';
  return 'provider';
}
