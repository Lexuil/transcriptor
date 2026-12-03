import { isOnlyAudioEvents, speakerLabel, speakerOrder, type Turn } from '@shared/guion';

export type Voice = { id: string; label: string; named: boolean; color: string; seconds: number; turns: Turn[] };

const COLORS = 8;

const normalize = (name: string) => name.trim().toLocaleLowerCase('es');

// Voces por orden de aparición. Dos voces con el mismo nombre son la misma persona: comparten color.
export function getVoices(turns: Turn[], names: Record<string, string>): Voice[] {
  const order = speakerOrder(turns);
  const byId = new Map<string, Turn[]>(order.map((id) => [id, []]));
  for (const t of turns) if (!isOnlyAudioEvents(t)) byId.get(t.speaker)?.push(t);

  const people: string[] = [];
  return order.map((id) => {
    const label = speakerLabel(id, order, names);
    const key = normalize(label);
    if (!people.includes(key)) people.push(key);
    const own = byId.get(id)!;
    return {
      id,
      label,
      named: Boolean(names[id]?.trim()),
      color: `var(--voice-${people.indexOf(key) % COLORS})`,
      seconds: own.reduce((sum, t) => sum + speechSeconds(t), 0),
      turns: own,
    };
  });
}

// Solo las palabras: las pausas dentro de un turno no son tiempo de voz
const speechSeconds = (t: Turn) =>
  t.words.reduce((sum, w) => (w.type === 'word' && w.start !== undefined && w.end !== undefined ? sum + w.end - w.start : sum), 0);

export const countPeople = (voices: Voice[]) => new Set(voices.map((v) => normalize(v.label))).size;

// Nombres escritos antes de transcribir -> voces, por orden de aparición. Es una propuesta: hay que confirmarla.
export function suggestNames(turns: Turn[], names: string[]): Record<string, string> {
  return Object.fromEntries(speakerOrder(turns).flatMap((id, i) => (names[i]?.trim() ? [[id, names[i].trim()]] : [])));
}

// Fragmento para reconocer una voz: su turno más largo
export const sampleTurn = (voice: Voice) => voice.turns.reduce<Turn | undefined>((a, b) => (!a || b.end - b.start > a.end - a.start ? b : a), undefined);
