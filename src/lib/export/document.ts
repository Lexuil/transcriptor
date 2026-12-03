// Contenido común de Word y PDF
import { fmt, isOnlyAudioEvents } from '@shared/guion';
import { baseName, formatDate, formatDuration } from '../format';
import { getVoices } from '../people';
import type { TranscriptRecord } from '../records';

export type DocumentContent = { title: string; details: string; blocks: { time?: string; speaker?: string; text: string }[] };

export function getDocumentContent(r: TranscriptRecord): DocumentContent {
  const voices = new Map(getVoices(r.turns, r.names).map((v) => [v.id, v.label]));
  const people = [...new Set(voices.values())];
  return {
    title: baseName(r.fileName),
    details: [
      `Transcrito el ${formatDate(r.createdAt)}`,
      r.durationInSeconds !== null && `Duración: ${formatDuration(r.durationInSeconds)}`,
      people.length > 0 && `Participantes: ${people.join(', ')}`,
    ].filter(Boolean).join('\n'),
    blocks: r.turns.length
      ? r.turns.map((t) => ({ time: fmt(t.start), speaker: isOnlyAudioEvents(t) ? undefined : voices.get(t.speaker), text: t.text.trim() }))
      : r.plainText.split(/\n+/).map((text) => ({ text })),
  };
}
