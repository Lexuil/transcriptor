import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { extractCost, extractListedRate, formatCost, rateFromCosts, sumCosts } from '../shared/cost.ts';
import { extractWords, formatGuion, wordsToTurns } from '../shared/guion.ts';
import { buildElevenLabsOptions } from '../shared/options.ts';

test('opciones: el umbral solo se envía si no se fija el número de personas', () => {
  expect(buildElevenLabsOptions({ threshold: 0.1 })).toEqual({ diarize: true, tagAudioEvents: true, diarizationThreshold: 0.1 });
  expect(buildElevenLabsOptions({ threshold: 0.1, numSpeakers: 3, tagAudioEvents: false, languageCode: 'es' })).toEqual({
    diarize: true, tagAudioEvents: false, numSpeakers: 3, languageCode: 'es',
  });
});

test('costo: admite texto y número; si falta o no es válido es null, nunca 0', () => {
  expect(extractCost({ gateway: { cost: '0.0352167181385' } })).toBeCloseTo(0.0352167);
  expect(extractCost({ gateway: { cost: 0 } })).toBe(0);
  for (const cost of [undefined, null, '', 'abc', -1, NaN]) expect(extractCost({ gateway: { cost } })).toBeNull();
  expect(extractCost(undefined)).toBeNull();
});

test('costo: formato y suma', () => {
  expect(formatCost(0.0352167)).toBe('0,035 USD');
  expect(formatCost(0.0002)).toBe('Menos de 0,001 USD');
  expect(formatCost(0)).toBe('0,00 USD');
  expect(formatCost(12.345)).toBe('12,35 USD');
  expect(formatCost(null)).toBe('No disponible');
  expect(sumCosts([{ cost: 0.1 }, { cost: null }, { cost: 0.25 }])).toBeCloseTo(0.35);
});

test('aproximado: usa la última transcripción con costo y duración fiables', () => {
  const entry = (cost: number | null, durationInSeconds: number | null) => ({ cost, durationInSeconds });
  expect(rateFromCosts([entry(null, 100), entry(0.5, 2), entry(0.1, 1000), entry(9, 1000)])).toBeCloseTo(0.0001);
  expect(rateFromCosts([entry(0, 100), entry(1, null)])).toBeNull();
});

test('aproximado: tarifa publicada', () => {
  const models = (rate: unknown) => ({ data: [{ id: 'otro' }, { id: 'm', pricing: { transcription_duration_cost_per_second: rate } }] });
  expect(extractListedRate(models('0.000061112'), 'm')).toBeCloseTo(0.000061112);
  for (const bad of [models('0'), models(undefined), models('x'), {}, null]) expect(extractListedRate(bad, 'm')).toBeNull();
});

test('guion: nombres por id de voz; los vacíos se numeran', () => {
  const turns = wordsToTurns([
    { text: 'Hola.', type: 'word', start: 0, end: 1, speaker_id: 'b' },
    { text: 'Qué tal.', type: 'word', start: 1, end: 2.5, speaker_id: 'a' },
  ]);
  expect(formatGuion(turns, { a: 'Ana', b: ' ' })).toBe('[00:00] HABLANTE 1: Hola.\n\n[00:01] ANA: Qué tal.');
  expect(turns[1].end).toBe(2.5);
});

// samples/ no se versiona. Se comparan tiempos y texto, no etiquetas: el guion guardado es de una
// versión anterior, que numeraba también los turnos de solo música.
test.skipIf(!existsSync('samples/audio.raw.json'))('regresión: mismos turnos que el guion de ejemplo', () => {
  const unlabel = (s: string) => s.trim().replace(/^(\[[\d:]+\]) HABLANTE \d+:/gm, '$1');
  const words = extractWords(JSON.parse(readFileSync('samples/audio.raw.json', 'utf8')))!;
  expect(unlabel(formatGuion(wordsToTurns(words)))).toBe(unlabel(readFileSync('samples/audio.guion.txt', 'utf8')));
});
