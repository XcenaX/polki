// Скриншоты ИИ-раскладки для проверки дизайна: настройки модели, предложенная раскладка, совет, гайд.
// Использование: node tests/ai-shots.mjs dist  (пишет tests/ai-shot-*.png, они не в git)
import fs from 'node:fs';
import path from 'node:path';
import { HERE, sleep, start } from './harness.mjs';

const dist = process.argv[2] ?? 'dist';
const fixture = JSON.parse(fs.readFileSync(path.join(HERE, 'ai-fixture.json'), 'utf8')).links;
const seed = {
  version: 2,
  sections: [{ id: 'inbox', name: 'Неразобранное' }, { id: 'work', name: 'Работа', icon: '💼' }],
  groups: [{ id: 'in1', sectionId: 'inbox', name: '', note: '', created: Date.now(), links: fixture.map((l, i) => ({ id: 'f' + i, url: l.url, title: l.title, note: '' })) }],
  trash: [],
};

for (const theme of ['dark', 'light']) {
  const b = await start({ extensionSource: dist, seed, models: path.join(HERE, 'models'), width: 1440, height: 900 });
  try {
    const app = await b.open(`chrome-extension://${b.extId}/app.html`);
    await app.front();
    await sleep(800);
    await app.eval(`chrome.storage.local.set({ aiLocalModels: ${theme === 'dark'}, guideSeen: true, pinDismissed: true, backupNudgeDismissed: true, theme: '${theme}' })`);
    await app.send('Page.reload');
    await sleep(1500);
    const shot = (name) => app.shot(`ai-shot-${theme}-${name}.png`);
    await app.click(`document.querySelector('#view-settings')`);
    await sleep(300);
    await shot('settings');
    await app.click(`document.querySelector('#ai')`);
    await sleep(600);
    await shot('ai-dialog');
    if (theme === 'dark') {
      await app.click(`document.querySelector('#ai-sort-inbox')`);
      for (let i = 0; i < 200 && !(await app.eval(`Boolean(document.querySelector('.ai-plan'))`)); i++) await sleep(250);
      await sleep(700);
      await app.eval(`document.querySelector('.plan-expand')?.click()`);
      await sleep(300);
      await shot('plan');
      await app.click(`document.querySelector('#ai-apply')`);
      await sleep(800);
      await shot('applied');
      const page = await b.open(b.site + encodeURIComponent('Шакшука на завтрак — простой рецепт'));
      await app.front();
      await sleep(400);
      await app.click(`document.querySelector('#toggle-desk')`);
      await sleep(400);
      await app.click(`[...document.querySelectorAll('.slip')].find((s) => s.textContent.includes('Шакшука'))`);
      for (let i = 0; i < 120 && !(await app.eval(`Boolean(document.querySelector('.ai-hint [cmdk-item]'))`)); i++) await sleep(250);
      await sleep(300);
      await shot('advice');
      await app.key('Escape');
      await app.click(`document.querySelector('#close-desk')`);
      await b.send('Target.closeTarget', { targetId: page.targetId });
    }
    const p = await b.open(b.site + encodeURIComponent('Ещё одна вкладка'));
    await app.front();
    await sleep(400);
    await app.key('Escape');
    await app.click(`document.querySelector('#view-settings')`);
    await app.click(`document.querySelector('#guide')`);
    await sleep(400);
    await shot('guide-1');
    await app.click(`document.querySelector('#guide-next')`);
    await sleep(400);
    await shot('guide-2');
    await b.send('Target.closeTarget', { targetId: p.targetId });
  } finally {
    await b.stop();
  }
}
console.log('done');
