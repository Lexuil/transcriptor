import 'fake-indexeddb/auto';
import { Packer } from 'docx';
import { createStore, update } from 'idb-keyval';
import JSZip from 'jszip';
import { expect, test } from 'vitest';
import type { TranscriptPayload } from '../shared/api.ts';
import { sumCosts } from '../shared/cost.ts';
import type { ScribeWord } from '../shared/guion.ts';
import { parseEvents } from '../src/lib/api-client.ts';
import { getDocumentContent } from '../src/lib/export/document.ts';
import { buildDocx } from '../src/lib/export/docx.ts';
import { canRenderPdf, toPdfBlob } from '../src/lib/export/pdf.ts';
import { srtTime, toSrt } from '../src/lib/export/srt.ts';
import { countPeople, getVoices } from '../src/lib/people.ts';
import { addRecord, createRecord, deleteRecord, listCosts, listHistory, loadRecord, saveRecord } from '../src/lib/records.ts';
import { findMatches } from '../src/lib/search.ts';

const say = (speaker: string, start: number, text: string): ScribeWord[] =>
  text.split(' ').flatMap((t, i) => [
    { text: t, type: 'word' as const, start: start + i * 0.5, end: start + i * 0.5 + 0.4, speaker_id: speaker },
    { text: ' ', type: 'spacing' as const, speaker_id: speaker },
  ]);

const payload = (over: Partial<TranscriptPayload> = {}): TranscriptPayload => ({
  id: crypto.randomUUID(),
  text: 'x',
  words: [
    { text: '[música]', type: 'audio_event', start: 0, end: 1, speaker_id: 's0' },
    ...say('s1', 1, '¿Cómo empezó el año, señor Núñez?'),
    ...say('s2', 5, 'Muy bien, gracias.'),
    ...say('s3', 8, 'Adiós.'),
  ],
  language: 'spa',
  durationInSeconds: 9,
  cost: 0.02,
  mock: false,
  ...over,
});

test('personas: los nombres siguen el orden de aparición y el mismo nombre une dos voces', () => {
  const r = createRecord(payload(), 'a.mp3', ['Ana', '', 'Luis']);
  expect(r.names).toEqual({ s1: 'Ana', s3: 'Luis' });
  const voices = getVoices(r.turns, { ...r.names, s3: ' ana ' });
  expect(voices.map((v) => v.label)).toEqual(['Ana', 'Hablante 2', 'ana']);
  expect(voices[0].color).toBe(voices[2].color);
  expect(countPeople(voices)).toBe(2);
});

test('historial y costos: borrar una transcripción no reduce el gasto; la simulada no suma', async () => {
  const a = createRecord(payload(), 'a.mp3', [], 1);
  const b = createRecord(payload({ cost: null }), 'b.mp3', [], 2);
  const mock = createRecord(payload({ mock: true, cost: null }), 'c.mp3', [], 3);
  for (const r of [a, b, mock, a]) await addRecord(r);
  expect((await listHistory()).length).toBe(3);
  expect((await listCosts()).length).toBe(2);
  await deleteRecord(a.id);
  expect(await loadRecord(a.id)).toBeUndefined();
  expect((await listHistory()).map((h) => h.id)).not.toContain(a.id);
  expect(sumCosts(await listCosts())).toBeCloseTo(0.02);
});

test('historial: refleja los nombres corregidos y completa las entradas de la primera versión', async () => {
  const r = createRecord(payload(), 'd.mp3', ['Ana']);
  await addRecord(r);
  const mine = async () => (await listHistory()).find((h) => h.id === r.id)!;
  expect(await mine()).toMatchObject({ language: 'spa', people: ['Ana', 'Hablante 2', 'Hablante 3'] });
  await saveRecord({ ...r, names: { s1: 'Ana', s2: 'Luis', s3: 'ANA' } });
  expect((await mine()).people.length).toBe(2);
  await update<object[]>('historial', (l = []) => l.map((s) => ({ ...s, people: undefined, language: undefined })), createStore('transcriptor', 'datos'));
  expect(await mine()).toMatchObject({ language: 'spa', people: expect.arrayContaining(['Luis']) });
});

test('srt: bloques numerados, cortos, ordenados y sin solaparse', () => {
  const words = [...say('s1', 0, Array(60).fill('palabra').join(' ')), ...say('s2', 29, 'Interrumpo.')];
  const srt = toSrt(createRecord(payload({ words }), 'a.mp3', []).turns, { s1: 'Ana' });
  const cues = srt.trim().split('\n\n').map((c) => c.split('\n'));
  expect(cues[0][0]).toBe('1');
  expect(cues[0][2]).toMatch(/^Ana: palabra/);
  expect(cues.at(-1)!.at(-1)).toBe('Hablante 2: Interrumpo.');
  const times = cues.map((c) => c[1].split(' --> '));
  times.forEach(([start, end], i) => {
    expect(end > start).toBe(true);
    if (i) expect(start >= times[i - 1][1]).toBe(true);
  });
  for (const [, , ...lines] of cues) {
    expect(lines.length).toBeLessThanOrEqual(2);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(50);
  }
  expect(srtTime(3661.5)).toBe('01:01:01,500');
});

test('srt: un turno corregido usa el texto nuevo dentro de su intervalo', () => {
  const { turns } = createRecord(payload(), 'a.mp3', []);
  turns[2] = { ...turns[2], text: 'Texto corregido', edited: true };
  const srt = toSrt(turns, {});
  expect(srt).toContain('00:00:05,000 --> 00:00:06,400\nHablante 2: Texto corregido');
  expect(srt).not.toContain('gracias');
  expect(srt).toContain('[música]');
  expect(srt).not.toContain(': [música]');
});

test('word: contiene nombres, tiempos y tildes', async () => {
  const content = getDocumentContent(createRecord(payload(), 'Reunión.mp3', ['Íñigo']));
  const zip = await JSZip.loadAsync(await Packer.toBuffer(buildDocx(content)));
  const xml = await zip.file('word/document.xml')!.async('string');
  for (const s of ['Reunión', 'Íñigo', '00:01', '¿Cómo empezó el año, señor Núñez?', '[música]']) expect(xml).toContain(s);
});

test('pdf: se genera; avisa de alfabetos que la fuente no cubre', async () => {
  const blob = await toPdfBlob(getDocumentContent(createRecord(payload(), 'Reunión.mp3', [])));
  expect(await blob.slice(0, 5).text()).toBe('%PDF-');
  expect(canRenderPdf('¿Cómo está, señor Núñez? «Bien» — 100 %…')).toBe(true);
  expect(canRenderPdf('こんにちは')).toBe(false);
});

test('sin hablantes: los documentos usan el texto plano', () => {
  const r = createRecord(payload({ words: null, text: 'Uno.\nDos.' }), 'a.mp3', ['Ana']);
  expect(getDocumentContent(r).blocks).toEqual([{ text: 'Uno.' }, { text: 'Dos.' }]);
});

test('búsqueda: ignora tildes y mayúsculas y conserva posiciones', () => {
  expect(findMatches('Adiós, ADIOS', 'adios')).toEqual([[0, 5], [7, 12]]);
  expect(findMatches('Hola', '  ')).toEqual([]);
});

test('respuesta del servidor: ignora latidos y líneas cortadas', () => {
  expect(parseEvents('{"type":"heartbeat"}\n{"type":"error","code":"timeout"}\n')).toEqual({ type: 'error', code: 'timeout' });
  expect(parseEvents('{"type":"heartbeat"}\n{"type":"resu')).toBeUndefined();
  expect(parseEvents('<html>502</html>')).toBeUndefined();
});
