// Нагрузочная проверка: много шкафов, много книг, огромная библиотека.
// Использование: node tests/stress.mjs dist   (скриншоты — tests/stress-*.png)
import fs from 'node:fs';
import path from 'node:path';
import { HERE, sleep, start } from './harness.mjs';

const dist = process.argv[2] ?? 'dist';
const only = process.argv[3];
const EMOJI = ['💼', '🎓', '✈️', '🎮', '🏠', '📊', '🛒', '🎬'];
const COLORS = ['#5b8def', '#3fae7a', '#e0a030', '#9b72e8', '#e8706a', '#2fb0bd'];

function library({ sections, booksPer, linksPer, bigShelf = 0 }) {
  const lib = { version: 2, sections: [{ id: 'inbox', name: 'Неразобранное' }], groups: [], trash: [] };
  for (let s = 0; s < sections; s++) {
    lib.sections.push({ id: `s${s}`, name: `Шкаф номер ${s + 1} с длинным названием`, icon: EMOJI[s % 8], color: COLORS[s % 6] });
  }
  const shelves = lib.sections.map((s) => s.id);
  let n = 0;
  shelves.forEach((sid, si) => {
    const count = si === 1 && bigShelf ? bigShelf : booksPer;
    for (let b = 0; b < count; b++) {
      const links = Array.from({ length: linksPer }, (_, l) => ({
        id: `l${n}-${l}`, url: `https://site${l % 37}.example.com/page/${n}/${l}?q=${'x'.repeat(l % 40)}`,
        title: `Страница ${l + 1} из книги ${n + 1}: довольно длинный заголовок вкладки`, note: l % 9 === 0 ? 'заметка' : '',
      }));
      lib.groups.push({ id: `b${n}`, sectionId: sid, name: b % 3 ? `Книга ${n + 1}` : '', note: '', created: Date.now() - n * 1000, touched: Date.now(), links });
      n++;
    }
  });
  return lib;
}

const cases = [
  { name: '100-shelves', title: '100 шкафов × 3 книги × 5 ссылок', lib: library({ sections: 100, booksPer: 3, linksPer: 5 }) },
  { name: '100-books', title: 'полка со 100 книгами × 10 ссылок', lib: library({ sections: 6, booksPer: 4, linksPer: 10, bigShelf: 100 }) },
  { name: '20k-links', title: '50 шкафов × 20 книг × 20 ссылок = 20 000', lib: library({ sections: 50, booksPer: 20, linksPer: 20 }) },
].filter((c) => !only || c.name === only);

for (const c of cases) {
  const links = c.lib.groups.reduce((n, g) => n + g.links.length, 0);
  const bytes = Buffer.byteLength(JSON.stringify(c.lib));
  const b = await start({ extensionSource: dist, seed: c.lib, width: 1440, height: 900 });
  try {
    const t0 = Date.now();
    const app = await b.open(`chrome-extension://${b.extId}/app.html`);
    await app.eval(`new Promise((r) => { const tick = () => document.querySelector('.stacks .book') ? r() : setTimeout(tick, 20); tick(); })`);
    const loadMs = Date.now() - t0;
    await app.front();
    await app.eval(`document.querySelector('#guide-skip')?.click(); document.querySelector('#pin-later')?.click()`);
    await sleep(500);
    const dom = await app.eval(`({ books: document.querySelectorAll('.book').length, entries: document.querySelectorAll('.entry').length, nodes: document.getElementsByTagName('*').length,
      overflow: [document.body.scrollWidth > innerWidth, (() => { const s = document.querySelector('.stacks'); return s.scrollWidth > s.clientWidth + 1; })(), (() => { const s = document.querySelector('.catalog'); return s.scrollWidth > s.clientWidth + 1; })()] })`);

    // время действия: переименовать первую книгу (изменение → сохранение → перерисовка)
    if (process.env.PROFILE) { await app.send('Profiler.enable'); await app.send('Profiler.setSamplingInterval', { interval: 200 }); await app.send('Profiler.start'); }
    const renameMs = await app.eval(`(async () => {
      const t = performance.now();
      document.querySelector('.stacks .book .title').click();
      await new Promise((r) => setTimeout(r, 0));
      const input = document.querySelector('.inline-edit');
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      set.call(input, 'Проверка'); input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return Math.round(performance.now() - t);
    })()`);

    if (process.env.PROFILE) {
      const { profile } = await app.send('Profiler.stop');
      const self = new Map(); const dt = profile.timeDeltas; const byId = new Map(profile.nodes.map((n) => [n.id, n]));
      profile.samples.forEach((id, i) => { const n = byId.get(id); const k = (n.callFrame.functionName || '(anon)') + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + (dt[i] || 0)); });
      console.log('PROFILE', JSON.stringify([...self].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => [k, Math.round(v / 1000)])));
    }
    // перетаскивание книги: время на каждое движение мыши
    const from = await app.eval(`(() => { const r = document.querySelector('.stacks .book .cover-meta').getBoundingClientRect(); return [r.x + 20, r.y + 5]; })()`);
    await app.mouse('mousePressed', from[0], from[1]);
    const moves = [];
    for (let i = 1; i <= 25; i++) {
      const t = Date.now();
      await app.mouse('mouseMoved', from[0] + i * 12, from[1] + i * 9, { buttons: 1 });
      await app.eval('new Promise((r) => requestAnimationFrame(() => r()))');
      moves.push(Date.now() - t);
    }
    await app.key('Escape');
    await app.mouse('mouseReleased', from[0], from[1]);
    moves.sort((a, b) => a - b);

    // поиск и Ctrl+K
    const searchMs = await app.eval(`(async () => {
      const t = performance.now(); const s = document.querySelector('#search');
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      set.call(s, 'книга 7'); s.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const ms = Math.round(performance.now() - t);
      set.call(s, ''); s.dispatchEvent(new Event('input', { bubbles: true }));
      return ms;
    })()`);
    const t1 = Date.now();
    await app.key('k', { ctrl: true });
    await app.eval(`new Promise((r) => { const tick = () => document.querySelector('[cmdk-item]') ? r() : setTimeout(tick, 10); tick(); })`);
    const paletteMs = Date.now() - t1;
    await app.key('Escape');

    const stored = await app.eval(`chrome.storage.local.getBytesInUse(null)`);
    await sleep(300);
    const shot = async (name) => {
      const { data } = await app.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(HERE, `stress-${c.name}-${name}.png`), Buffer.from(data, 'base64'));
    };
    await app.eval(`document.querySelector('.stacks').scrollTo({ top: 0 }); document.querySelector('.catalog').scrollTo({ top: 99999 })`);
    await sleep(300);
    await shot('top');
    await app.eval(`document.querySelector('.stacks').scrollTo({ top: document.querySelector('.stacks').scrollHeight * 0.5 })`);
    await sleep(300);
    await shot('middle');

    console.log(JSON.stringify({
      case: c.title, links, json_kb: Math.round(bytes / 1024), stored_kb: Math.round(stored / 1024),
      load_ms: loadMs, rename_ms: renameMs, search_ms: searchMs, palette_ms: paletteMs,
      drag_move_ms: { median: moves[12], worst: moves.at(-1) }, ...dom, errors: [...new Set(b.errors)].slice(0, 3),
    }));
  } finally {
    await b.stop();
  }
}
