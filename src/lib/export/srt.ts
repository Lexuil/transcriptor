import { isOnlyAudioEvents, speakerLabel, speakerOrder, type Turn } from '@shared/guion';

const MAX_LINE = 42;
const MAX_CHARS = MAX_LINE * 2;
const MAX_SECONDS = 6;
const MAX_GAP = 1;

type Cue = { start: number; end: number; text: string };

export function srtTime(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const pad = (n: number, size = 2) => String(n).padStart(size, '0');
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
}

// Bloques cortos que no separan palabras; se corta también en pausas y finales de frase
function cuesFromWords(turn: Turn, prefix: string): Cue[] {
  const cues: Cue[] = [];
  let cue: Cue | undefined;
  for (const w of turn.words) {
    if (w.type === 'spacing') {
      if (cue) cue.text += w.text;
      continue;
    }
    const start = w.start ?? cue?.end ?? turn.start;
    const end = Math.max(w.end ?? start, start);
    const full =
      cue &&
      (cue.text.length + w.text.length > MAX_CHARS ||
        end - cue.start > MAX_SECONDS ||
        start - cue.end > MAX_GAP ||
        (/[.?!…]\s*$/.test(cue.text) && cue.text.length > MAX_LINE));
    if (!cue || full) {
      cue = { start, end, text: (cues.length ? '' : prefix) + w.text };
      cues.push(cue);
    } else {
      cue.text += (/\s$/.test(cue.text) ? '' : ' ') + w.text;
      cue.end = end;
    }
  }
  return cues;
}

// Un turno corregido ya no tiene tiempos por palabra: se reparte según la longitud del texto
function cuesFromText(turn: Turn, prefix: string): Cue[] {
  const chunks: string[] = [];
  for (const word of (prefix + turn.text).trim().split(/\s+/)) {
    const last = chunks.length - 1;
    if (last >= 0 && chunks[last].length + word.length < MAX_CHARS) chunks[last] += ` ${word}`;
    else chunks.push(word);
  }
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  let done = 0;
  const at = (chars: number) => turn.start + ((turn.end - turn.start) * chars) / total;
  return chunks.map((text) => ({ text, start: at(done), end: at((done += text.length)) }));
}

function wrap(text: string): string {
  if (text.length <= MAX_LINE) return text;
  // El espacio más cercano al centro deja dos líneas equilibradas
  const middle = text.length / 2;
  let cut = -1;
  for (let i = text.indexOf(' '); i >= 0; i = text.indexOf(' ', i + 1)) if (cut < 0 || Math.abs(i - middle) < Math.abs(cut - middle)) cut = i;
  return cut < 0 ? text : `${text.slice(0, cut)}\n${text.slice(cut + 1)}`;
}

export function toSrt(turns: Turn[], names: Record<string, string>): string {
  const order = speakerOrder(turns);
  const cues = turns.flatMap((turn) => {
    const prefix = !isOnlyAudioEvents(turn) ? `${speakerLabel(turn.speaker, order, names)}: ` : '';
    return turn.edited ? cuesFromText(turn, prefix) : cuesFromWords(turn, prefix);
  });
  return cues
    .map((c, i) => {
      // Dos personas que hablan a la vez no deben producir bloques superpuestos
      const next = cues[i + 1]?.start ?? Infinity;
      const end = Math.max(c.start + 0.1, Math.min(c.end, next));
      return `${i + 1}\n${srtTime(c.start)} --> ${srtTime(end)}\n${wrap(c.text.trim().replace(/\s+/g, ' '))}\n`;
    })
    .join('\n');
}
