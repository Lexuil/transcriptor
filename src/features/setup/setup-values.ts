import { SIMILAR_VOICES_THRESHOLD, type TranscribeOptions } from '@shared/options';

export type SetupValues = {
  file: File | null;
  // null = detección automática
  numSpeakers: number | null;
  names: string[];
  language: string;
  tagAudioEvents: boolean;
  similarVoices: boolean;
};

export const emptySetup: SetupValues = { file: null, numSpeakers: null, names: [], language: 'auto', tagAudioEvents: true, similarVoices: false };

export const LANGUAGES = [
  ['es', 'Español'],
  ['en', 'Inglés'],
  ['pt', 'Portugués'],
  ['fr', 'Francés'],
  ['it', 'Italiano'],
  ['de', 'Alemán'],
  ['ca', 'Catalán'],
] as const;

export const toOptions = (v: SetupValues): TranscribeOptions => ({
  numSpeakers: v.numSpeakers ?? undefined,
  threshold: !v.numSpeakers && v.similarVoices ? SIMILAR_VOICES_THRESHOLD : undefined,
  languageCode: v.language === 'auto' ? undefined : v.language,
  tagAudioEvents: v.tagAudioEvents,
});
