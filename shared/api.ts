// Contrato entre la web y el servidor.
import type { ScribeWord } from './guion.ts';

export type HealthResponse = { ok: true; configured: boolean; mock: boolean; maxUploadMb: number };

// USD por segundo de audio, según la tarifa publicada
export type PricingResponse = { ratePerSecond: number | null };

export type TranscriptPayload = {
  id: string;
  text: string;
  // null si el proveedor no devolvió palabras con hablante
  words: ScribeWord[] | null;
  language: string | null;
  durationInSeconds: number | null;
  cost: number | null;
  mock: boolean;
};

export type ErrorCode =
  | 'invalid_file'
  | 'invalid_options'
  | 'too_large'
  | 'not_configured'
  | 'auth'
  | 'credits'
  | 'rate_limit'
  | 'timeout'
  | 'no_speech'
  | 'rejected'
  | 'provider';

// POST /api/transcribe responde una línea JSON por evento (NDJSON)
export type TranscribeEvent =
  | { type: 'heartbeat' }
  | { type: 'result'; transcript: TranscriptPayload }
  | { type: 'error'; code: ErrorCode };

export const AUDIO_EXTENSIONS = ['mp3', 'wav', 'm4a', 'mp4', 'aac', 'ogg', 'oga', 'opus', 'flac', 'webm'];

export const hasAudioExtension = (name: string) => AUDIO_EXTENSIONS.includes(name.split('.').pop()?.toLowerCase() ?? '');
