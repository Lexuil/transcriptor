// Recorrido completo con el modo simulado. Necesita samples/audio.mp3 y samples/audio.raw.json.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const AUDIO = 'samples/audio.mp3';
test.skip(!existsSync(AUDIO), 'faltan los archivos de samples/');

let problems: string[];
test.beforeEach(async ({ page }) => {
  problems = [];
  await page.route('**/api/pricing', (r) => r.fulfill({ json: { ratePerSecond: 0.00006 } }));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
});
test.afterEach(() => expect(problems).toEqual([]));

const shot = (page: Page, name: string, fullPage = false) => page.screenshot({ path: `test-results/shots/${name}.png`, fullPage });

async function transcribe(page: Page) {
  await page.goto('/');
  await page.getByTestId('audio-input').setInputFiles(AUDIO);
  await page.getByLabel('¿Cuántas personas hablan?').click();
  await page.getByRole('option', { name: '6 personas', exact: true }).click();
  await page.getByLabel('Nombre de la persona 1', { exact: true }).fill('Carla');
  await page.getByLabel('Nombre de la persona 2', { exact: true }).fill('Pau');
  await page.getByRole('button', { name: 'Transcribir' }).click();
}

test('transcribir, revisar, descargar y recuperar del historial', async ({ page }) => {
  await page.goto('/');
  await shot(page, '1-inicio');
  await transcribe(page);
  await expect(page.getByRole('heading', { name: 'Transcribiendo…' })).toBeVisible();
  await shot(page, '2-proceso');
  await expect(page.getByRole('heading', { name: '¿Quién es quién?' })).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '3-resultado');

  // Reproducir desde un turno lo resalta
  await page.getByRole('button', { name: 'Reproducir desde 00:27' }).click();
  await expect(page.locator('li[aria-current=true]')).toContainText('varias voces');
  await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
  await shot(page, '4-reproduciendo');
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();

  // El fragmento de una voz arranca y se puede pausar
  await page.getByRole('button', { name: 'Oír la voz de Pau' }).click();
  await page.getByRole('button', { name: 'Pausar la voz de Pau' }).click();

  // Renombrar y confirmar
  await page.getByLabel('Nombre de Hablante 3').fill('Edina');
  await page.getByLabel('Nombre de Hablante 3').press('Enter');
  await expect(page.locator('ol')).toContainText('Edina');
  await page.getByRole('button', { name: 'Los nombres son correctos' }).click();
  await expect(page.getByRole('button', { name: 'Los nombres son correctos' })).toBeHidden();

  // Corregir
  const turn = page.locator('[data-turn]').filter({ hasText: 'varias voces' });
  await turn.hover();
  await turn.getByRole('button', { name: /Corregir/ }).click();
  await page.getByLabel('Texto corregido').fill('Texto corregido a mano.');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('ol')).toContainText('Texto corregido a mano.');

  // Buscar sin tildes
  await page.getByRole('searchbox').fill('podcast');
  await expect(page.getByText(/Aparece en \d+ intervenciones/)).toBeVisible();
  await shot(page, '5-busqueda');
  await page.getByRole('button', { name: 'Borrar la búsqueda' }).click();

  for (const [name, ext, magic] of [['Word', 'docx', 'PK'], ['PDF', 'pdf', '%PDF'], ['Texto', 'txt', ''], ['Subtítulos', 'srt', '']]) {
    await page.getByRole('button', { name: 'Descargar' }).click();
    if (ext === 'docx') await shot(page, '6-descargas');
    const download = page.waitForEvent('download');
    await page.getByRole('menuitem', { name }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(`audio.${ext}`);
    const path = `test-results/downloads/audio.${ext}`;
    await file.saveAs(path);
    const content = await readFile(path, 'latin1');
    expect(content.startsWith(magic)).toBe(true);
    if (!magic) {
      const text = await readFile(path, 'utf8');
      expect(text).toContain('Texto corregido a mano.');
      expect(text.toLowerCase()).toContain('edina:');
    }
  }

  // Al recargar se conserva todo menos el audio
  await page.reload();
  await expect(page.locator('ol')).toContainText('Texto corregido a mano.');
  await page.getByTestId('attach-input').setInputFiles(AUDIO);
  await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Nueva' }).click();
  await page.getByRole('button', { name: 'Historial' }).click();
  await page.waitForTimeout(400);
  await shot(page, '7-historial');
  await page.getByRole('button', { name: 'Borrar audio.mp3' }).click();
  await page.getByRole('button', { name: 'Borrar', exact: true }).click();
  await expect(page.getByText('Todavía no hay transcripciones')).toBeVisible();
});

const turnVisible = (page: Page) =>
  page.locator('li[aria-current=true]').evaluate((e) => {
    const { top, bottom } = e.getBoundingClientRect();
    return bottom > 0 && top < innerHeight - 64;
  });

test.describe('pantalla grande', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test('línea de tiempo, indicador y seguimiento del texto', async ({ page }) => {
    await transcribe(page);
    const lane = page.getByRole('button', { name: /Momentos en que habla Hablante 4/ });
    await expect(lane).toBeVisible();

    expect((await page.getByLabel('Nombre de Carla').boundingBox())!.width).toBeGreaterThan(180);

    // Dos columnas
    const [left, right] = await Promise.all([page.getByRole('heading', { name: '¿Quién es quién?' }).boundingBox(), page.getByRole('heading', { name: 'Transcripción', exact: true }).boundingBox()]);
    expect(right!.x).toBeGreaterThan(left!.x + 300);
    expect(Math.abs(right!.y - left!.y)).toBeLessThan(40);

    // Pulsar cerca del único bloque de la voz 4 lleva el audio, el indicador y el texto allí
    const box = (await lane.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.42, box.y + 10);
    await expect(page.getByText(/^Ir a \d\d:\d\d$/)).toBeVisible();
    await shot(page, '13-grande-bloque');
    await page.mouse.click(box.x + box.width * 0.42, box.y + 10);
    await expect(page.locator('li[aria-current=true]')).toContainText('Hablante 4');
    await expect.poll(() => turnVisible(page)).toBe(true);
    const x = (await page.getByTestId('playhead').nth(3).boundingBox())!.x;
    expect((x - box.x) / box.width).toBeGreaterThan(0.3);
    const back = page.getByRole('button', { name: 'Ir al texto actual' });
    await page.waitForTimeout(1200);
    await expect(back).toBeHidden();
    await shot(page, '14-grande-reproduciendo');

    // Al alejarse deja de seguir, aunque cambie el turno; el botón vuelve y reanuda
    await page.mouse.move(1100, 400);
    await page.mouse.wheel(0, -20_000);
    await expect(back).toBeVisible();
    await shot(page, '15-grande-alejado');
    const next = (n: number) => page.getByLabel('Posición en la grabación').fill(String(n));
    await page.waitForTimeout(1000); // termina el desplazamiento de la rueda
    const before = await page.evaluate(() => scrollY);
    await next(900);
    await page.waitForTimeout(800);
    expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(5);
    await back.click();
    await expect.poll(() => turnVisible(page)).toBe(true);
    await page.waitForTimeout(1200);
    await expect(back).toBeHidden();
    await next(300);
    await expect.poll(() => turnVisible(page)).toBe(true);

    // Con el teclado
    await lane.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('li[aria-current=true]')).toContainText('Hablante 4');

    // Si la búsqueda oculta el texto, pulsar un bloque la quita
    await page.getByRole('searchbox').fill('membership');
    await lane.click({ position: { x: box.width * 0.42, y: 10 } });
    await expect(page.getByRole('searchbox')).toHaveValue('');
    await expect.poll(() => turnVisible(page)).toBe(true);
  });
});

test('ayuda', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ayuda' }).click();
  await page.getByRole('button', { name: '4. Escucha y corrige' }).click();
  await expect(page.getByText(/Ir al texto actual/)).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '16-ayuda');
});

test('costos: muestra el actual y el total, que no baja al borrar el historial', async ({ page }) => {
  let n = 0;
  await page.route('**/api/transcribe', (route) => {
    const transcript = { id: `t${++n}`, text: 'Hola', words: [{ text: 'Hola', type: 'word', start: 0, end: 1, speaker_id: 's' }], language: 'spa', durationInSeconds: 1152, cost: n === 1 ? 0.0352167 : 1.2, mock: false };
    return route.fulfill({ contentType: 'application/x-ndjson', body: `{"type":"heartbeat"}\n${JSON.stringify({ type: 'result', transcript })}\n` });
  });
  // Sin transcripciones previas, el aproximado usa la tarifa publicada (1152,5 s x 0,00006)
  await page.goto('/');
  await page.getByTestId('audio-input').setInputFiles(AUDIO);
  await expect(page.locator('dl')).toContainText('0,069 USD');
  await shot(page, '17-aproximado');
  await transcribe(page);
  await expect(page.locator('dl')).toContainText('0,035 USD');
  await page.getByRole('button', { name: 'Nueva' }).click();
  // Después, lo que se cobró de verdad
  await page.getByTestId('audio-input').setInputFiles(AUDIO);
  await expect(page.locator('dl')).toContainText('0,035 USD');
  await transcribe(page);
  await expect(page.locator('dl')).toContainText('1,20 USD');
  const total = page.getByRole('button', { name: /Costo total: 1,24 USD/ });
  await total.click();
  await expect(page.getByText('2 transcripciones')).toBeVisible();
  await page.waitForTimeout(300);
  await shot(page, '8-costos');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Historial' }).click();
  await page.waitForTimeout(400);
  await shot(page, '18-historial');
  await page.getByRole('button', { name: 'Borrar audio.mp3' }).first().click();
  await page.getByRole('button', { name: 'Borrar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Borrar audio.mp3' })).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(total).toBeVisible();
});

test('errores: sin archivo, formato no admitido, fallo del servicio y cancelación conservan los datos', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Transcribir' }).click();
  await expect(page.getByText('Elige primero la grabación')).toBeVisible();
  await page.getByTestId('audio-input').setInputFiles({ name: 'nota.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
  await expect(page.getByText(/no es una grabación compatible/)).toBeVisible();

  await page.route('**/api/transcribe', (r) => r.fulfill({ contentType: 'application/x-ndjson', body: '{"type":"error","code":"credits"}\n' }));
  await transcribe(page);
  await expect(page.getByText('Se agotó el saldo del servicio')).toBeVisible();
  await expect(page.getByLabel('Nombre de la persona 1', { exact: true })).toHaveValue('Carla');
  await shot(page, '9-error');
  await page.unroute('**/api/transcribe');

  await page.getByRole('button', { name: 'Transcribir' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Cancelar transcripción' }).click();
  await expect(page.getByLabel('Nombre de la persona 1', { exact: true })).toHaveValue('Carla');
  await expect(page.getByText('audio.mp3')).toBeVisible();
});

test.describe('móvil y tema oscuro', () => {
  test.use({ viewport: { width: 375, height: 760 }, colorScheme: 'dark', hasTouch: true });
  test('cabe en pantalla', async ({ page }) => {
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await transcribe(page);
    await expect(page.getByRole('heading', { name: '¿Quién es quién?' })).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
    expect((await page.getByLabel('Nombre de Carla').boundingBox())!.width).toBeGreaterThan(140);
    await page.waitForTimeout(400);
    await shot(page, '10-movil-resultado');
    await page.getByRole('heading', { name: 'Transcripción' }).evaluate((e) => e.scrollIntoView());
    await page.waitForTimeout(300);
    await shot(page, '11-movil-texto');
    await page.getByRole('button', { name: 'Nueva' }).click();
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.waitForTimeout(200);
    await shot(page, '12-movil-inicio', true);
  });
});
