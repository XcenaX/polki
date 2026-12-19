// Снимки интерфейса на обоих языках для проверки глазами (в папку из аргумента, по умолчанию reports/i18n).
// Usage: node tests/i18n-shots.mjs dist [out_dir]
import fs from 'node:fs';
import path from 'node:path';
import { HERE, sleep, start } from './harness.mjs';

const dist = process.argv[2] ?? 'dist';
const out = path.resolve(process.argv[3] ?? path.join(HERE, '..', 'reports', 'i18n'));
fs.mkdirSync(out, { recursive: true });
const seed = JSON.parse(fs.readFileSync(path.join(HERE, 'demo-seed.json'), 'utf8'));

for (const lang of ['en', 'ru']) {
  const b = await start({ extensionSource: dist, seed, width: 1440, height: 900, grant: ['downloads'] });
  const shot = async (page, name) => {
    await page.shot(path.relative(HERE, path.join(out, `${lang}-${name}.png`)));
    console.log(`${lang}-${name}`);
  };
  try {
    await b.open(b.site + encodeURIComponent('Release checklist'));
    const app = await b.open(`chrome-extension://${b.extId}/app.html`);
    await app.front();
    await sleep(1200);
    await app.click(`document.querySelector('#guide-lang-${lang}')`);
    await sleep(400);
    await shot(app, '1-guide-lang');
    await app.click(`document.querySelector('#guide-next')`);
    await sleep(300);
    await shot(app, '2-guide-welcome');
    await app.click(`document.querySelector('#guide-next')`);
    await sleep(300);
    await shot(app, '3-guide-tabs');
    await app.click(`document.querySelector('#guide-skip')`);
    await sleep(400);
    await app.click(`document.querySelector('#toggle-desk')`);
    await sleep(500);
    await app.mouse('mouseMoved', 1, 1, { button: 'none' });
    await shot(app, '4-library');
    await app.click(`document.querySelector('#close-desk')`);
    await app.click(`document.querySelector('#view-settings')`);
    await sleep(400);
    await shot(app, '5-settings');
    await app.eval(`document.querySelector('#lang-settings').scrollIntoView({ block: 'center' })`);
    await sleep(300);
    await shot(app, '5b-settings-lang');
    await app.click(`document.querySelector('#view-all')`);
    await app.key('k', { ctrl: true });
    await sleep(400);
    await shot(app, '6-palette');
    await app.key('Escape');
    await app.click(`document.querySelector('#view-settings')`);
    await app.click(`document.querySelector('#backup')`);
    await sleep(500);
    await shot(app, '7-backup');
    await app.key('Escape');
    await app.click(`document.querySelector('#ai')`);
    await sleep(500);
    await shot(app, '8-ai');
    await app.key('Escape');
    await app.click(`document.querySelector('#view-all')`);
    // меню книги
    await app.eval(`document.querySelector('.book .menu-trigger, .book [aria-haspopup]')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`);
    await sleep(400);
    await shot(app, '9-book-menu');
    await app.key('Escape');
    await app.eval('chrome.action.openPopup()');
    let target;
    for (let i = 0; i < 40 && !target; i++) {
      target = (await b.targets()).find((t) => t.url.endsWith('/popup.html'));
      if (!target) await sleep(100);
    }
    if (target) {
      const popup = await b.attach(target.targetId);
      await b.decorate(popup);
      await sleep(800);
      await shot(popup, '10-popup');
    }
    if (b.errors.length) console.log('page errors:', [...new Set(b.errors)]);
  } finally {
    await b.stop();
  }
}
