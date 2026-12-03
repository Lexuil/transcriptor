// Tests del guion generado a partir de Scribe.

import { test } from 'vitest';
import assert from 'node:assert/strict';
import { extractWords, fmt, formatGuion, speakerOrder, wordsToTurns, type ScribeWord } from '../shared/guion.ts';

// Construye la lista de palabras como la devuelve Scribe: palabra, espacio, palabra...
function scribe(segments: [speaker: string, start: number, text: string][]): ScribeWord[] {
  const out: ScribeWord[] = [];
  for (const [speaker, start, text] of segments) {
    const tokens = text.split(' ');
    tokens.forEach((tok, i) => {
      const t = start + i * 0.35;
      const isEvent = /^\(.*\)$/.test(tok);
      out.push({
        text: tok,
        type: isEvent ? 'audio_event' : 'word',
        start: t,
        end: t + 0.3,
        speaker_id: speaker,
      });
      out.push({ text: ' ', type: 'spacing', start: t + 0.3, end: t + 0.35, speaker_id: speaker });
    });
  }
  return out;
}

// Respuesta simulada de transcribe() con la forma de providerMetadata.elevenlabs
const mockResult = {
  text: '…',
  durationInSeconds: 3725,
  providerMetadata: {
    elevenlabs: {
      words: scribe([
        ['speaker_0', 0.2, 'Buenos días, bienvenidos al programa.'],
        ['speaker_1', 3.1, 'Gracias por invitarme, Ana.'],
        ['speaker_0', 5.8, 'Cuéntanos, ¿cómo empezó el proyecto?'],
        ['speaker_1', 9.4, '(risas) Pues fue casi por accidente.'],
        ['speaker_2', 65.0, 'Perdón, ¿puedo agregar algo?'],
        ['speaker_0', 3700.5, 'Con esto cerramos. Hasta la próxima.'],
      ]),
    },
  },
};

test('guion: salida completa con nombres', () => {
  const words = extractWords(mockResult);
  assert.ok(words, 'debe extraer palabras de providerMetadata.elevenlabs.words');

  const turns = wordsToTurns(words);
  const guion = formatGuion(turns, ['Ana', 'Luis']);

  assert.equal(
    guion,
    [
      '[00:00] ANA: Buenos días, bienvenidos al programa.',
      '[00:03] LUIS: Gracias por invitarme, Ana.',
      '[00:05] ANA: Cuéntanos, ¿cómo empezó el proyecto?',
      '[00:09] LUIS: (risas) Pues fue casi por accidente.',
      '[01:05] HABLANTE 3: Perdón, ¿puedo agregar algo?',
      '[1:01:40] ANA: Con esto cerramos. Hasta la próxima.',
    ].join('\n\n'),
  );
});

test('guion: hablantes sin nombre se numeran por orden de aparición', () => {
  const turns = wordsToTurns(
    scribe([
      ['speaker_7', 0, 'Hola.'],
      ['speaker_2', 1, 'Hola.'],
    ]),
  );
  assert.deepEqual(speakerOrder(turns), ['speaker_7', 'speaker_2']);
  assert.equal(formatGuion(turns), '[00:00] HABLANTE 1: Hola.\n\n[00:01] HABLANTE 2: Hola.');
});

test('guion: turnos que son solo música no se atribuyen a nadie', () => {
  const turns = wordsToTurns([
    { text: '[melodía alegre]', type: 'audio_event', start: 0, speaker_id: 'speaker_0' },
    { text: ' ', type: 'spacing' },
    { text: 'Hola,', type: 'word', start: 3, speaker_id: 'speaker_1' },
    { text: ' ', type: 'spacing' },
    { text: 'Carla.', type: 'word', start: 3.4, speaker_id: 'speaker_1' },
    { text: ' ', type: 'spacing' },
    { text: 'Hola,', type: 'word', start: 5, speaker_id: 'speaker_0' },
    { text: ' ', type: 'spacing' },
    { text: 'Pau.', type: 'word', start: 5.4, speaker_id: 'speaker_0' },
  ]);
  assert.deepEqual(speakerOrder(turns), ['speaker_1', 'speaker_0']);
  assert.equal(
    formatGuion(turns, ['Pau', 'Carla']),
    '[00:00] [melodía alegre]\n\n[00:03] PAU: Hola, Carla.\n\n[00:05] CARLA: Hola, Pau.',
  );
});

test('turnos: palabras consecutivas del mismo hablante se unen en un solo turno', () => {
  const turns = wordsToTurns(
    scribe([
      ['speaker_0', 0, 'Primera frase.'],
      ['speaker_0', 2, 'Segunda frase.'],
    ]),
  );
  assert.equal(turns.length, 1);
  assert.equal(turns[0].text.trim(), 'Primera frase. Segunda frase.');
});

test('turnos: palabras sin speaker_id heredan el hablante anterior', () => {
  const turns = wordsToTurns([
    { text: 'Hola', type: 'word', start: 0, speaker_id: 'speaker_1' },
    { text: ' ', type: 'spacing' },
    { text: 'mundo', type: 'word', start: 0.5 },
  ]);
  assert.equal(turns.length, 1);
  assert.equal(turns[0].speaker, 'speaker_1');
  assert.equal(turns[0].text, 'Hola mundo');
});

test('turnos: espacios iniciales se ignoran y sin espacios se insertan', () => {
  const turns = wordsToTurns([
    { text: ' ', type: 'spacing' },
    { text: 'uno', type: 'word', start: 0 },
    { text: 'dos', type: 'word', start: 1 },
  ]);
  assert.equal(turns[0].speaker, 'speaker_0');
  assert.equal(turns[0].text, 'uno dos');
});

test('fmt: mm:ss y h:mm:ss', () => {
  assert.equal(fmt(0), '00:00');
  assert.equal(fmt(59.9), '00:59');
  assert.equal(fmt(605), '10:05');
  assert.equal(fmt(3600), '1:00:00');
});

test('extractWords: sin palabras devuelve undefined', () => {
  assert.equal(extractWords({ text: 'hola' }), undefined);
  assert.equal(extractWords({ providerMetadata: { elevenlabs: { words: [] } } }), undefined);
});
