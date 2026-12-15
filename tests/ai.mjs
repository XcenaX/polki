// ИИ-раскладка в настоящем Chrome: модель, план раскладки, применение и отмена, подсказка книги, гайд, окно на панели.
// Модель берётся из tests/models (npm run test:ai сам её скачает), чтобы тесты не зависели от сети.
// Использование: node tests/ai.mjs dist
import fs from 'node:fs';
import path from 'node:path';
import { check, expect, HERE, report, sleep, start } from './harness.mjs';

const dist = process.argv[2] ?? 'dist';
const models = path.join(HERE, 'models');
if (!fs.existsSync(path.join(models, 'Xenova/multilingual-e5-small/onnx/model_quantized.onnx'))) {
  console.log('Нет модели в tests/models — запустите: node tests/fetch-model.mjs');
  process.exit(1);
}
const fixture = JSON.parse(fs.readFileSync(path.join(HERE, 'ai-fixture.json'), 'utf8')).links;
const now = Date.now();
const link = (l, i) => ({ id: 'f' + i, url: l.url, title: l.title, note: '' });
const seed = {
  version: 2,
  sections: [
    { id: 'inbox', name: 'Неразобранное' },
    { id: 'work', name: 'Работа', icon: '💼' },
  ],
  groups: [
    { id: 'w1', sectionId: 'work', name: 'Задачи', note: '', created: now, links: [{ id: 'w1a', url: 'https://company.atlassian.net/browse/PROJ-1', title: 'PROJ-1 Подготовить релиз - Jira', note: '' }] },
    { id: 'in1', sectionId: 'inbox', name: '', note: '', created: now, links: fixture.slice(0, 45).map(link) },
    { id: 'in2', sectionId: 'inbox', name: '', note: '', created: now, links: fixture.slice(45).map((l, i) => link(l, i + 45)) },
  ],
  trash: [],
};
const topicOf = Object.fromEntries(fixture.map((l, i) => ['f' + i, l.topic]));

const b = await start({ extensionSource: dist, seed, models, height: 1100 });
try {
  const app = await b.open(`chrome-extension://${b.extId}/app.html`);
  await app.front();
  await sleep(800);
  await app.eval(`chrome.storage.local.set({ aiLocalModels: true, guideSeen: true, pinDismissed: true, backupNudgeDismissed: true })`);
  await app.send('Page.reload');
  await sleep(1500);
  const q = (s) => `document.querySelector(${JSON.stringify(s)})`;
  const lib = () => app.eval(`chrome.storage.local.get('polki').then((r) => r.polki)`);
  const waitFor = async (expr, ms = 90_000) => {
    for (let t = 0; t < ms; t += 250) {
      if (await app.eval(expr)) return true;
      await sleep(250);
    }
    return false;
  };

  await check('settings show the AI card; the model counts as downloaded', async () => {
    await app.click(q('#view-settings'));
    const card = await app.eval(`document.querySelector('#ai .setting-text span')?.textContent`);
    await app.click(q('#ai'));
    await sleep(300);
    const status = await app.eval(`document.querySelector('#ai-status')?.textContent`);
    expect([card.startsWith('Модель готова'), status], [true, 'Модель скачана и готова (118 МБ).']);
  });

  let plan;
  await check('«Разложить «Неразобранное»» builds a plan with themed shelves', async () => {
    const t0 = Date.now();
    await app.click(q('#ai-sort-inbox'));
    const shown = await waitFor(`Boolean(document.querySelector('.ai-plan'))`);
    plan = await app.eval(`[...document.querySelectorAll('.plan-shelf')].map((s) => ({ name: s.querySelector('.plan-name').value ?? s.querySelector('.plan-name').textContent, books: s.querySelectorAll('.plan-book').length, links: [...s.querySelectorAll('.plan-count')].reduce((n, c) => n + Number(c.textContent), 0) }))`);
    console.log('  план за', Date.now() - t0, 'мс:', plan.map((s) => `${s.name}(${s.books}/${s.links})`).join(', '));
    await sleep(600);
    await app.shot('ai-plan.png');
    const names = plan.map((s) => s.name);
    expect([shown, names.includes('Работа'), names.includes('Разработка'), names.includes('Путешествия'), plan.length >= 8], [true, true, true, true, true]);
  });

  await check('rename a new shelf, skip one, apply; links land by topic', async () => {
    await app.eval(`(() => {
      const shelves = [...document.querySelectorAll('.plan-shelf')];
      const travel = shelves.find((s) => s.querySelector('.plan-name').value === 'Путешествия');
      const input = travel.querySelector('input.plan-name');
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      set.call(input, 'Поездки');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      shelves.find((s) => s.querySelector('.plan-name').value === 'Новости')?.querySelector('header input[type=checkbox]').click();
    })()`);
    await sleep(200);
    await app.click(q('#ai-apply'));
    await sleep(800);
    const l = await lib();
    const sectionOf = Object.fromEntries(l.groups.flatMap((g) => g.links.map((x) => [x.id, l.sections.find((s) => s.id === g.sectionId)?.name])));
    const names = { dev: 'Разработка', work: 'Работа', learning: 'Учёба', shopping: 'Покупки', travel: 'Поездки', food: 'Кухня', fun: 'Досуг', finance: 'Финансы', health: 'Здоровье', home: 'Дом' };
    const right = Object.entries(topicOf).filter(([id, topic]) => sectionOf[id] === names[topic]).length;
    const inbox = l.groups.filter((g) => g.sectionId === 'inbox').reduce((n, g) => n + g.links.length, 0);
    console.log(`  верно по темам: ${right} из ${fixture.length}, осталось в «Неразобранном»: ${inbox}`);
    await app.shot('ai-applied.png');
    expect([right / fixture.length >= 0.85, l.sections.some((s) => s.name === 'Поездки'), l.sections.some((s) => s.name === 'Новости')], [true, true, false]);
  });

  await check('one undo puts everything back', async () => {
    await app.click(q('#undo'));
    await sleep(500);
    const l = await lib();
    expect([l.sections.length, l.groups.filter((g) => g.sectionId === 'inbox').reduce((n, g) => n + g.links.length, 0)], [2, fixture.length]);
  });

  await check('apply again for the next checks', async () => {
    await app.eval(`window.polkiAi().then((m) => m.sortInbox())`);
    await waitFor(`Boolean(document.querySelector('.ai-plan'))`);
    await app.click(q('#ai-apply'));
    await sleep(800);
    expect((await lib()).sections.length > 5, true);
  });

  await check('«Куда поставить?» suggests a fitting book first', async () => {
    const page = await b.open(b.site + encodeURIComponent('Шакшука на завтрак — простой рецепт'));
    await app.front();
    await sleep(500);
    await app.click(q('#toggle-desk'));
    await sleep(500);
    await app.click(`[...document.querySelectorAll('.slip')].find((s) => s.textContent.includes('Шакшука'))`);
    const ok = await waitFor(`Boolean(document.querySelector('.ai-hint [cmdk-item]'))`, 30_000);
    const hint = await app.eval(`document.querySelector('.ai-hint [cmdk-item] .cmd-sub')?.textContent`);
    await app.shot('ai-suggest.png');
    await app.key('Escape');
    await app.click(q('#close-desk'));
    await b.send('Target.closeTarget', { targetId: page.targetId });
    expect([ok, hint], [true, 'Кухня']);
  });

  await check('a tab with no fitting shelf gets «Создать шкаф» advice that works', async () => {
    const page = await b.open(b.site + encodeURIComponent('Главные новости дня: что произошло в мире'));
    await app.front();
    await sleep(500);
    await app.click(q('#toggle-desk'));
    await sleep(500);
    await app.click(`[...document.querySelectorAll('.slip')].find((s) => s.textContent.includes('новости дня'))`);
    const ok = await waitFor(`document.querySelector('.ai-hint [data-kind=new]')?.getAttribute('aria-selected') === 'true'`, 60_000);
    const text = await app.eval(`document.querySelector('.ai-hint [data-kind=new] .cmd-title')?.textContent`);
    const chosen = await app.eval(`document.querySelector('.ai-hint [data-kind=new]')?.getAttribute('aria-selected')`);
    console.log('  совет:', JSON.stringify(await app.eval('globalThis.polkiLastAdvice')));
    await app.shot('ai-new-shelf.png');
    await app.key('Enter');
    await sleep(500);
    const l = await lib();
    const section = l.sections.find((s) => s.name === 'Новости');
    const book = section && l.groups.find((g) => g.sectionId === section.id);
    await app.click(q('#close-desk'));
    await b.send('Target.closeTarget', { targetId: page.targetId });
    expect([ok, text, chosen, book?.links[0]?.title], [true, 'Создать шкаф «📰 Новости»', 'true', 'Page Главные новости дня: что произошло в мире']);
  });

  await check('popup suggests a book for the current tab', async () => {
    const page = await b.open(b.site + encodeURIComponent('Пицца маргарита в духовке — рецепт'));
    await page.front();
    await app.eval('chrome.action.openPopup()');
    let target;
    for (let i = 0; i < 40 && !target; i++) {
      target = (await b.targets()).find((t) => t.url.endsWith('/popup.html'));
      if (!target) await sleep(100);
    }
    const popup = await b.attach(target.targetId);
    await sleep(600);
    await popup.eval(`document.querySelector('#one').click()`);
    let hint = null;
    for (let i = 0; i < 120 && !hint; i++) {
      hint = await popup.eval(`document.querySelector('.ai-hint [cmdk-item] .cmd-sub')?.textContent ?? null`);
      if (!hint) await sleep(250);
    }
    await b.send('Target.closeTarget', { targetId: target.targetId }).catch(() => undefined);
    await b.send('Target.closeTarget', { targetId: page.targetId });
    expect(hint, 'Кухня');
  });

  await check('guide slide 2 offers both ways; «Всё в «Неразобранное»» saves open tabs', async () => {
    const p1 = await b.open(b.site + encodeURIComponent('Открытая вкладка один'));
    const p2 = await b.open(b.site + encodeURIComponent('Открытая вкладка два'));
    await app.front();
    await app.key('Escape');
    await sleep(600);
    await app.click(q('#view-settings'));
    await app.click(q('#guide'));
    await app.click(q('#guide-next'));
    const title = await app.eval(`document.querySelector('.guide h2').textContent`);
    const choices = await app.eval(`[...document.querySelectorAll('.guide-choice strong')].map((n) => n.textContent)`);
    const picked = await app.eval(`document.querySelector('.guide-choice.on strong')?.textContent`);
    const next = await app.eval(`document.querySelector('#guide-next').textContent`);
    await app.shot('ai-guide.png');
    const before = (await lib()).groups.filter((g) => g.sectionId === 'inbox').length;
    await app.click(q('#guide-import'));
    await app.click(q('#guide-next'));
    await sleep(500);
    const after = await lib();
    const added = after.groups.filter((g) => g.sectionId === 'inbox').length - before;
    const titles = after.groups.filter((g) => g.sectionId === 'inbox').flatMap((g) => g.links.map((x) => x.title));
    for (const p of [p1, p2]) await b.send('Target.closeTarget', { targetId: p.targetId });
    expect([title, choices, picked, next, added >= 1, titles.includes('Page Открытая вкладка два')], ['Перенесём ваши вкладки?', ['Всё в «Неразобранное»', 'Разложит ИИ'], 'Разложит ИИ', 'Продолжить', true, true]);
  });

  report(b.errors);
} catch (error) {
  console.log('harness stopped:', error.stack);
  report(b.errors);
} finally {
  await b.stop();
}
