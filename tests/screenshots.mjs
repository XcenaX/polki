// Screenshots for the README, made from demo data (tests/demo-seed.json), never from real tabs.
// Usage: npm run screenshots   (writes docs/*.png)
import fs from 'node:fs';
import path from 'node:path';
import { HERE, sleep, start } from './harness.mjs';

const dist = process.argv[2] ?? 'dist';
const seed = JSON.parse(fs.readFileSync(path.join(HERE, 'demo-seed.json'), 'utf8'));
// Dates relative to today: fresh books stay clean, «Конференция 2025» shows the dust.
const DAY = 86_400_000;
seed.groups.forEach((g, i) => {
  g.created = g.touched = Date.now() - (g.id === 'demo-old' ? 400 : i + 1) * DAY;
});
const docs = path.join(HERE, '..', 'docs');
fs.mkdirSync(docs, { recursive: true });
const shot = async (page, name) => {
  await page.shot(path.relative(HERE, path.join(docs, name)));
  console.log('docs/' + name);
};

const b = await start({ extensionSource: dist, seed, width: 1440, height: 900, grant: ['downloads'] });
try {
  for (const title of ['Чек-лист релиза', 'Письмо от бухгалтерии', 'Билеты Алматы — Тбилиси']) {
    await b.open(b.site + encodeURIComponent(title));
  }
  const app = await b.open(`chrome-extension://${b.extId}/app.html`);
  await app.front();
  await sleep(1200);
  // первый запуск: закрыть мини-гайд и полосу «Закрепить вкладку»
  await app.click(`document.querySelector('#guide-skip')`);
  // копии включены и свежие: ни напоминания, ни жёлтой точки на снимках
  await app.eval("chrome.runtime.sendMessage({ type: 'backup-now' })");
  await sleep(1500);
  await app.click(`document.querySelector('#pin-later')`);
  const theme = async () => {
    await app.click(`document.querySelector('#view-settings')`);
    await app.click(`document.querySelector('#theme')`);
    await app.click(`document.querySelector('#view-all')`);
  };
  if ((await app.eval('document.documentElement.dataset.theme')) !== 'dark') await theme();
  await app.click(`document.querySelector('#toggle-desk')`);
  await sleep(500);
  await app.mouse('mouseMoved', 1, 1, { button: 'none' });
  await shot(app, 'screenshot-night.png');

  await app.click(`document.querySelector('#close-desk')`);
  await theme();
  await sleep(500);
  await app.eval(`document.getElementById('stacks').scrollTo({ top: 0 })`);
  await app.mouse('mouseMoved', 1, 1, { button: 'none' });
  await shot(app, 'screenshot-day.png');

  await app.key('k', { ctrl: true });
  await app.type('react');
  await sleep(400);
  await shot(app, 'screenshot-palette.png');
  await app.key('Escape');

  // Окно кнопки на панели — в ночном зале.
  await theme();
  await app.eval('chrome.action.openPopup()');
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    target = (await b.targets()).find((t) => t.url.endsWith('/popup.html'));
    if (!target) await sleep(100);
  }
  const popup = await b.attach(target.targetId);
  await b.decorate(popup);
  await sleep(800);
  await popup.click(`document.querySelector('#all')`);
  await sleep(500);
  await shot(popup, 'screenshot-popup.png');
  if (b.errors.length) console.log('page errors:', [...new Set(b.errors)]);
} finally {
  await b.stop();
}
