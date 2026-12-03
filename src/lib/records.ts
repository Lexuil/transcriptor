// Historial y costos en IndexedDB de este navegador. El audio nunca se guarda.
import { createStore, del, get, set, update } from 'idb-keyval';
import type { TranscriptPayload } from '@shared/api';
import { wordsToTurns, type Turn } from '@shared/guion';
import { getVoices, suggestNames } from './people';

export type Summary = { id: string; fileName: string; createdAt: number; durationInSeconds: number | null; cost: number | null; mock: boolean; language: string | null; people: string[] };

export type TranscriptRecord = Omit<Summary, 'people'> & {
  turns: Turn[];
  // Solo se usa si el proveedor no separó hablantes (turns vacío)
  plainText: string;
  names: Record<string, string>;
  suggestedNames: string[];
  namesConfirmed: boolean;
};

export type CostEntry = Pick<Summary, 'id' | 'fileName' | 'createdAt' | 'durationInSeconds' | 'cost'>;

const store = createStore('transcriptor', 'datos');
const HISTORY = 'historial';
const COSTS = 'costos';
const recordKey = (id: string) => `transcripcion:${id}`;

const toSummary = ({ id, fileName, createdAt, durationInSeconds, cost, mock, language, turns, names }: TranscriptRecord): Summary => ({
  id, fileName, createdAt, durationInSeconds, cost, mock, language,
  people: [...new Map(getVoices(turns, names).map((v) => [v.label.toLocaleLowerCase('es'), v.label])).values()],
});

export function createRecord(p: TranscriptPayload, fileName: string, suggested: string[], createdAt = Date.now()): TranscriptRecord {
  const turns = p.words ? wordsToTurns(p.words) : [];
  const suggestedNames = suggested.map((n) => n.trim()).filter(Boolean);
  return {
    id: p.id,
    fileName,
    createdAt,
    durationInSeconds: p.durationInSeconds,
    cost: p.cost,
    mock: p.mock,
    language: p.language,
    turns,
    plainText: p.text,
    names: suggestNames(turns, suggested),
    suggestedNames,
    namesConfirmed: false,
  };
}

export async function listHistory(): Promise<Summary[]> {
  const list = (await get<Summary[]>(HISTORY, store)) ?? [];
  // Entradas guardadas por la primera versión, sin personas ni idioma
  const old = list.filter((s) => !s.people);
  if (!old.length) return list;
  const fixed = new Map<string, Summary>();
  for (const s of old) {
    const record = await loadRecord(s.id);
    fixed.set(s.id, record ? toSummary(record) : { ...s, language: null, people: [] });
  }
  const upgrade = (l: Summary[] = []) => l.map((s) => (s.people ? s : (fixed.get(s.id) ?? s)));
  await update<Summary[]>(HISTORY, upgrade, store);
  return upgrade(list);
}
export const listCosts = async () => (await get<CostEntry[]>(COSTS, store)) ?? [];
export const loadRecord = (id: string) => get<TranscriptRecord>(recordKey(id), store);

export async function addRecord(record: TranscriptRecord) {
  // Primero el gasto: es lo que no se puede recuperar. El modo simulado no gasta.
  if (!record.mock) {
    const { id, fileName, createdAt, durationInSeconds, cost } = record;
    const entry: CostEntry = { id, fileName, createdAt, durationInSeconds, cost };
    await update<CostEntry[]>(COSTS, (list = []) => [entry, ...list.filter((e) => e.id !== id)], store);
  }
  await set(recordKey(record.id), record, store);
  await update<Summary[]>(HISTORY, (list = []) => [toSummary(record), ...list.filter((e) => e.id !== record.id)], store);
}

export async function saveRecord(record: TranscriptRecord) {
  await set(recordKey(record.id), record, store);
  // Los nombres también se ven en el historial
  await update<Summary[]>(HISTORY, (list = []) => list.map((s) => (s.id === record.id ? toSummary(record) : s)), store);
}

// Borra el texto, no el gasto
export async function deleteRecord(id: string) {
  await update<Summary[]>(HISTORY, (list = []) => list.filter((e) => e.id !== id), store);
  await del(recordKey(id), store);
}
