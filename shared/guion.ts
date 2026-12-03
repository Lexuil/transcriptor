// Lógica pura para convertir las palabras de ElevenLabs Scribe en un guion.
// Sin dependencias de Node ni del navegador: la usan la web, el servidor y el CLI.

export type ScribeWord = {
  text: string;
  type: 'word' | 'spacing' | 'audio_event';
  start?: number;
  end?: number;
  speaker_id?: string;
};

export type Turn = {
  speaker: string;
  start: number;
  end: number;
  text: string;
  // Palabras con tiempos, para los subtítulos
  words: ScribeWord[];
  // El texto se corrigió a mano y ya no coincide con `words`
  edited?: boolean;
};

// Nombres por orden de aparición (CLI) o por id de voz (web)
export type SpeakerNames = string[] | Record<string, string>;

// Agrupa palabras consecutivas del mismo hablante en turnos
export function wordsToTurns(words: ScribeWord[]): Turn[] {
  const turns: Turn[] = [];
  for (const w of words) {
    const last = turns.at(-1);

    // Los espacios se pegan al turno actual para no partir turnos por error
    if (w.type === 'spacing') {
      if (last) {
        last.text += w.text;
        last.words.push(w);
      }
      continue;
    }

    const speaker = w.speaker_id ?? last?.speaker ?? 'speaker_0';
    if (!last || last.speaker !== speaker) {
      const start = w.start ?? last?.end ?? 0;
      turns.push({ speaker, start, end: w.end ?? start, text: w.text.trimStart(), words: [w] });
    } else {
      const needsSpace = !/\s$/.test(last.text) && !/^\s/.test(w.text);
      last.text += (needsSpace ? ' ' : '') + w.text;
      last.end = Math.max(last.end, w.end ?? w.start ?? 0);
      last.words.push(w);
    }
  }
  return turns;
}

// Segundos -> mm:ss o h:mm:ss
export function fmt(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// Turno compuesto solo por eventos de audio, p. ej. "[melodía alegre]"
export const isOnlyAudioEvents = (t: Pick<Turn, 'text'>) => /^\s*(\[[^\]]*\]\s*)+$/.test(t.text);

// Orden de aparición de los hablantes (ignorando turnos que son solo música/ruido)
export function speakerOrder(turns: Turn[]): string[] {
  const order: string[] = [];
  for (const t of turns) if (!isOnlyAudioEvents(t) && !order.includes(t.speaker)) order.push(t.speaker);
  return order;
}

// Nombre visible de una voz; sin nombre se numera por orden de aparición
export function speakerLabel(id: string, order: string[], names: SpeakerNames = []): string {
  const i = order.indexOf(id);
  const name = Array.isArray(names) ? names[i] : names[id];
  return name?.trim() || `Hablante ${i + 1}`;
}

// Turnos -> texto del guion
export function formatGuion(turns: Turn[], names: SpeakerNames = []): string {
  const order = speakerOrder(turns);
  const label = (id: string) => speakerLabel(id, order, names).toUpperCase();
  return turns
    .map((t) =>
      isOnlyAudioEvents(t)
        ? `[${fmt(t.start)}] ${t.text.trim()}`
        : `[${fmt(t.start)}] ${label(t.speaker)}: ${t.text.trim()}`,
    )
    .join('\n\n');
}

// Extrae las palabras de la respuesta de transcribe() (providerMetadata.elevenlabs.words)
export function extractWords(result: unknown): ScribeWord[] | undefined {
  const words = (result as any)?.providerMetadata?.elevenlabs?.words;
  return Array.isArray(words) && words.length ? (words as ScribeWord[]) : undefined;
}
