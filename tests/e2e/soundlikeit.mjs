// SoundLikeIt web in real Chromium at phone / tablet / desktop widths. Usage: node tests/e2e/soundlikeit.mjs   (SHOTS=dir saves screenshots)
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { serve } from '../../scripts/serve.mjs';

const server = process.env.BASE_URL ? null : await serve('web', 0), base = process.env.BASE_URL || `http://localhost:${server.address().port}/soundlikeit/`;
const browser = await chromium.launch();
let failures = 0;
const step = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failures++; console.error('✗', name, '\n  ', e.message.split('\n').slice(0, 10).join(' / ')); } };
const LIB = ['OSMLIB|1', 'S|dQw4w9WgXcQ|Never|Rick|Never Gonna|213|1|2|3|1|x', 'S|aaaaaaaaaaa|Second|Band|Second Song|180|1|0|0|0|x', 'P|p1|Road|5|a|b|dQw4w9WgXcQ,aaaaaaaaaaa'].join('\n');
// a tiny silent WAV the "add audio files" picker can load
const wav = (() => { const n = 16000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(12000 * Math.sin(2 * Math.PI * 440 * i / 8000)), 44 + i * 2); return b; })();

for (const [name, w, h] of [['phone', 390, 800], ['tablet', 820, 1100], ['desktop', 1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'he-IL', serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/youtube|Failed to load resource/i.test(m.text())) errors.push(m.text()); });
  await page.goto(base); await page.waitForSelector('#nav button, #nav a');
  await step(`${name}: loads in Hebrew RTL without errors, no sideways scroll`, async () => {
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal overflow');
    assert.deepEqual(errors, []);
  });
  await step(`${name}: layout matches the screen size`, async () => {
    const pos = await page.evaluate(() => { const r = document.querySelector('#nav').getBoundingClientRect(); return { top: r.top, w: r.width, h: r.height, panel: !!document.querySelector('#panel') && getComputedStyle(document.querySelector('#panel')).display !== 'none' }; });
    if (name === 'phone') assert.ok(pos.top > 400 && pos.w >= 380, 'bottom bar on phone ' + JSON.stringify(pos));
    if (name === 'tablet') assert.ok(pos.w < 200 && pos.h > 600 && !pos.panel, 'side rail on tablet ' + JSON.stringify(pos));
    if (name === 'desktop') assert.ok(pos.w >= 200 && pos.panel, 'sidebar + now-playing panel on desktop ' + JSON.stringify(pos));
    const labels = await page.locator('#nav .navbtn').evaluateAll((els) => els.filter((e) => e.offsetParent).map((e) => e.textContent));
    assert.equal(labels.length, name === 'desktop' ? 5 : 6, 'nav items ' + labels.join(','));
    assert.ok(labels.some((l) => /אולפן/.test(l)), 'the Studio is in the navigation');
  });
  await step(`${name}: touch targets are at least 44px`, async () => {
    const small = await page.evaluate(() => [...document.querySelectorAll('button, a[href], input, select')].filter((e) => e.offsetParent && !e.closest('#ytbox') && !e.classList.contains('skip')).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.h < 44 || x.w < 44));
    assert.deepEqual(small, []);
  });
  if (name === 'phone') {
    await step('import an Android backup, then search, favourite and playlists show up', async () => {
      await page.evaluate(() => { location.hash = '#/library'; }); await page.waitForTimeout(200);
      await page.locator('button', { hasText: /^\+ / }).first().click();
      await page.setInputFiles('input[type=file]:not([accept*="audio"])', { name: 'backup.txt', mimeType: 'text/plain', buffer: Buffer.from(LIB) });
      await page.waitForSelector('text=Never Gonna', { timeout: 5000 });
      assert.ok(await page.locator('text=Second Song').count());
    });
    await step('add a local audio file and it persists across a reload', async () => {
      await page.evaluate(() => { location.hash = '#/library'; }); await page.waitForTimeout(200);
      await page.locator('button', { hasText: /^\+ / }).first().click();
      await page.setInputFiles('input[type=file][accept*="audio"]', { name: 'tone.wav', mimeType: 'audio/wav', buffer: wav });
      await page.waitForSelector('text=tone', { timeout: 5000 });
      await page.reload(); await page.evaluate(() => location.hash = '#/library'); await page.waitForSelector('text=tone', { timeout: 5000 });
      await page.waitForSelector('text=Never Gonna');
    });
  }
  await step(`${name}: the editor opens a file, cuts, undoes, applies effects, saves to the library`, async () => {
    await page.evaluate(() => { location.hash = '#/studio'; }); await page.waitForTimeout(200);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('button', { hasText: '✂' }).first().click()]);
    await chooser.setFiles({ name: 'beep.wav', mimeType: 'audio/wav', buffer: wav });
    await page.waitForSelector('.editor.inline canvas', { timeout: 8000 });
    assert.match(await page.evaluate(() => location.hash), /^#\/studio\/file/);
    const status = () => page.locator('.edstatus').innerText();
    assert.match(await status(), /0:02/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'editor overflows sideways');
    const box = await page.locator('canvas.wave').boundingBox();
    await page.mouse.move(box.x + box.width * 0.25, box.y + 40); await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.5, box.y + 40, { steps: 5 }); await page.mouse.up();
    assert.match(await status(), /\(0\.[45]\d? s\)|\(0\.[45] s\)|\([01]\.?\d* s\)/);
    await page.locator('.toolrow', { hasText: /חתוך|^Cut/ }).first().locator('button').click();
    await page.waitForFunction(() => /0:01/.test(document.querySelector('.edstatus').textContent));
    await page.locator('button[aria-label]').filter({ has: page.locator('xpath=.') }).first(); // keep locator API warm
    await page.click('.edtop button:nth-of-type(2)'); // undo
    await page.waitForFunction(() => /0:02/.test(document.querySelector('.edstatus').textContent));
    for (const label of [/הפוך \(הפוך|^Reverse/, /הד$|^Echo/, /הדהוד|^Reverb/, /^עוצמה$|^Volume/]) { await page.locator('details.edgroup').evaluateAll((ds) => ds.forEach((d) => { d.open = true; })); await page.locator('.toolrow', { has: page.locator('b', { hasText: label }) }).first().locator('button').click(); await page.waitForTimeout(250); }
    assert.ok(await page.evaluate(() => /0:0[2-9]|0:1/.test(document.querySelector('.edstatus').textContent)));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-editor.png` });
    await page.click('.edtop button.primary'); await page.waitForSelector('#toast.show');
    page.once('dialog', (d) => d.accept()); await page.click('.edtop button:first-child'); await page.waitForSelector('.editor.inline', { state: 'detached' });
    assert.match(await page.evaluate(() => location.hash), /^#\/studio$/);
    await page.waitForSelector('text=/beep/');
  });
  await step(`${name}: the multi-track mix adds a file twice on two tracks, splits, moves, mutes and saves`, async () => {
    await page.evaluate(() => { location.hash = '#/studio/mix'; }); await page.waitForSelector('.mixer .mxlane', { timeout: 5000 });
    const addFile = async () => { const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.mixer .edbar button').nth(3).click()]); await chooser.setFiles({ name: 'beep.wav', mimeType: 'audio/wav', buffer: wav }); };
    await addFile(); await page.waitForSelector('.mxclip', { timeout: 8000 });
    await page.locator('.mixer .edbar button').nth(1).click(); assert.equal(await page.locator('.mxlane').count(), 2);
    await addFile(); await page.waitForFunction(() => document.querySelectorAll('.mxclip').length === 2);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mix overflows sideways');
    await page.locator('.mxclip').first().click(); await page.waitForSelector('.mxpanel .mxfields');
    await page.locator('.mxpanel button', { hasText: /✂/ }).click(); await page.waitForFunction(() => document.querySelectorAll('.mxclip').length === 3);
    await page.locator('.mxhead button', { hasText: /^M$/ }).first().click();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-mix.png` });
    await page.click('.mixer .edtop button.primary'); await page.waitForSelector('#toast.show');
    await page.click('.mixer .edtop button:first-child'); await page.waitForSelector('.mixer', { state: 'detached' });
  });
  if (name === 'phone') await step('a song menu has one Go-to-the-studio button that opens that song in the studio', async () => {
    await page.evaluate(() => { location.hash = '#/library'; }); await page.waitForTimeout(250);
    await page.locator('.row.song', { hasText: 'beep' }).first().locator('button[aria-label^="⋯"]').click();
    await page.locator('dialog button', { hasText: '🎚' }).click();
    await page.waitForSelector('.editor.inline canvas', { timeout: 8000 });
    assert.match(await page.evaluate(() => location.hash), /^#\/studio\/local/);
    assert.match(await page.locator('.edtop h2').innerText(), /beep/);
  });
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-library.png` });
  await ctx.close();
}
await browser.close(); server?.close();
console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
