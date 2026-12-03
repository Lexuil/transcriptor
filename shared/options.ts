// Parámetros de ElevenLabs Scribe, comunes al servidor y al CLI.

export const MODEL_ID = 'elevenlabs/scribe-v2';
export const MAX_SPEAKERS = 32;

// Umbral bajo = separa más las voces parecidas, con riesgo de partir a una persona en dos
export const SIMILAR_VOICES_THRESHOLD = 0.1;

export type TranscribeOptions = {
  // MÁXIMO de personas que hablan; sin valor, se detecta automáticamente
  numSpeakers?: number;
  // 0.1–0.4. Scribe lo ignora si se indica numSpeakers
  threshold?: number;
  languageCode?: string;
  tagAudioEvents?: boolean;
};

export type ElevenLabsOptions = {
  diarize: boolean;
  tagAudioEvents: boolean;
  numSpeakers?: number;
  diarizationThreshold?: number;
  languageCode?: string;
};

export function buildElevenLabsOptions(o: TranscribeOptions): ElevenLabsOptions {
  const out: ElevenLabsOptions = { diarize: true, tagAudioEvents: o.tagAudioEvents ?? true };
  if (o.numSpeakers) out.numSpeakers = o.numSpeakers;
  else if (o.threshold) out.diarizationThreshold = o.threshold;
  if (o.languageCode) out.languageCode = o.languageCode;
  return out;
}
