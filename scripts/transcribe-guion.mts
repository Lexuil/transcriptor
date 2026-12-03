// Transcribe un audio con ElevenLabs Scribe v2 (vía Vercel AI Gateway) y lo convierte en guion.
//
// Uso:
//   npm run guion -- audio.mp3 [--speakers 6 | --threshold 0.1] [--lang es] [--names "Ana,Luis"]
//
// Requisitos:
//   npm install
//   AI_GATEWAY_API_KEY en el entorno o en .env
//
// Salida:
//   <audio>.guion.txt  -> guion con turnos por hablante y marca de tiempo
//   <audio>.raw.json   -> respuesta completa (para depurar)

import { transcribe } from 'ai';
import { readFile, writeFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { buildElevenLabsOptions, MODEL_ID } from '../shared/options.ts';
import { extractWords, fmt, formatGuion, speakerOrder, wordsToTurns } from '../shared/guion.ts';

// ---------- Argumentos ----------
const args = process.argv.slice(2);
const audioPath = args[0];
if (!audioPath || audioPath.startsWith('--')) {
  console.error('Uso: npm run guion -- audio.mp3 [--speakers 6 | --threshold 0.1] [--lang es] [--names "Ana,Luis"]');
  process.exit(1);
}
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const numSpeakers = opt('speakers') ? Number(opt('speakers')) : undefined;
const threshold = opt('threshold') ? Number(opt('threshold')) : undefined;
const languageCode = opt('lang');
const names = opt('names')?.split(',').map((n) => n.trim()).filter(Boolean) ?? [];

const elevenlabs = buildElevenLabsOptions({ numSpeakers, threshold, languageCode });

// ---------- Transcripción ----------
console.log('Transcribiendo… (un audio de 1 hora puede tardar unos minutos)');
console.log('Opciones:', JSON.stringify(elevenlabs));
const result = await transcribe({
  model: MODEL_ID,
  audio: await readFile(audioPath),
  providerOptions: { elevenlabs },
});
if (result.warnings?.length) console.warn('Avisos del proveedor:', JSON.stringify(result.warnings));

const base = basename(audioPath, extname(audioPath));
await writeFile(`${base}.raw.json`, JSON.stringify(result, null, 2));

const words = extractWords(result);
if (!words) {
  console.error(
    'No llegaron palabras con hablante. Revisa ' + `${base}.raw.json` +
      ' (providerMetadata). El texto plano está en result.text.',
  );
  await writeFile(`${base}.guion.txt`, result.text);
  process.exit(1);
}

const turns = wordsToTurns(words);
const guion = formatGuion(turns, names);
await writeFile(`${base}.guion.txt`, guion + '\n');

console.log(`Listo: ${turns.length} turnos, ${speakerOrder(turns).length} hablantes detectados.`);

// Resumen por hablante, para ver rápido si la diarización juntó voces distintas
const stats = new Map<string, { words: number; sec: number; first: number }>();
for (const w of words) {
  if (w.type !== 'word' || !w.speaker_id) continue;
  const s = stats.get(w.speaker_id) ?? { words: 0, sec: 0, first: w.start ?? 0 };
  s.words++;
  s.sec += (w.end ?? 0) - (w.start ?? 0);
  stats.set(w.speaker_id, s);
}
speakerOrder(turns).forEach((id, i) => {
  const s = stats.get(id);
  if (s) console.log(`  ${(names[i] ?? `HABLANTE ${i + 1}`).padEnd(12)} ${id}: ${s.words} palabras, ~${Math.round(s.sec)} s de voz, aparece en ${fmt(s.first)}`);
});
console.log(`Guion: ${base}.guion.txt   |   Respuesta completa: ${base}.raw.json`);
console.log(`Duración: ${Math.round(result.durationInSeconds ?? 0)} s`);
