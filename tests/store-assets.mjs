// Картинки для Chrome Web Store из демо-данных: store/*.png
//   screenshot-1..5 — 1280×800, promo-small — 440×280, promo-marquee — 1400×560.
// Использование: npm run store-assets
import fs from 'node:fs';
import path from 'node:path';
import { HERE, sleep, start } from './harness.mjs';

const root = path.join(HERE, '..');
const dist = process.argv[2] ?? path.join(root, 'dist');
const outDir = path.join(root, 'store');
fs.mkdirSync(outDir, { recursive: true });

const seed = JSON.parse(fs.readFileSync(path.join(HERE, 'demo-seed.json'), 'utf8'));
const DAY = 86_400_000;
seed.groups.forEach((g, i) => (g.created = g.touched = Date.now() - (i + 1) * DAY));

const asset = (pattern) => {
  const name = fs.readdirSync(path.join(dist, 'assets')).find((f) => f.startsWith(pattern));
  return `data:font/woff2;base64,${fs.readFileSync(path.join(dist, 'assets', name)).toString('base64')}`;
};
const fonts = `
  @font-face { font-family: Lora; font-weight: 400 700; src: url(${asset('lora-cyrillic-wght')}) format('woff2'); unicode-range: U+0400-045F; }
  @font-face { font-family: Lora; font-weight: 400 700; src: url(${asset('lora-latin-wght')}) format('woff2'); }
  @font-face { font-family: Inter; font-weight: 100 900; src: url(${asset('inter-cyrillic-wght')}) format('woff2'); unicode-range: U+0400-045F; }
  @font-face { font-family: Inter; font-weight: 100 900; src: url(${asset('inter-latin-wght')}) format('woff2'); }`;
const icon = `data:image/png;base64,${fs.readFileSync(path.join(dist, 'icons', '128.png')).toString('base64')}`;

const b = await start({ extensionSource: dist, seed, width: 1280, height: 800, grant: ['downloads'] });
const size = async (page, width, height) => {
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(300);
};
const save = async (page, name, width, height) => {
  const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } });
  fs.writeFileSync(path.join(outDir, name), Buffer.from(data, 'base64'));
  console.log(`store/${name}`);
  return data;
};
// Отдельная страница с готовым HTML (плитки и рамка для окна кнопки).
const render = async (html, name, width, height) => {
  const file = path.join(outDir, '.render.html');
  fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>${fonts} * { box-sizing: border-box; } html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; }</style>${html}`);
  const page = await b.open('file:///' + file.replace(/\\/g, '/'));
  await size(page, width, height);
  await page.eval('document.fonts.ready.then(() => true)');
  await sleep(300);
  await save(page, name, width, height);
  await b.send('Target.closeTarget', { targetId: page.targetId });
  fs.rmSync(file, { force: true });
};

try {
  const sites = [];
  for (const title of ['Чек-лист релиза', 'Письмо от бухгалтерии', 'Билеты Алматы — Тбилиси']) sites.push(await b.open(b.site + encodeURIComponent(title)));
  const app = await b.open(`chrome-extension://${b.extId}/app.html`);
  await size(app, 1280, 800);
  await app.front();
  await sleep(1200);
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
  const still = async () => {
    await app.eval('document.activeElement?.blur()');
    await app.mouse('mouseMoved', 1, 1, { button: 'none' });
    await sleep(300);
  };

  // 1. Библиотека в ночном зале
  await still();
  await save(app, 'screenshot-1-library.png', 1280, 800);

  // 2. Стол и окно «Куда поставить?»
  await app.click(`document.querySelector('#toggle-desk')`);
  await sleep(400);
  await app.click(`document.querySelector('.slip')`);
  await sleep(300);
  await app.type('спринт');
  await sleep(400);
  await save(app, 'screenshot-2-desk.png', 1280, 800);
  await app.key('Escape');
  await app.click(`document.querySelector('#close-desk')`);

  // 3. Дневной зал, шкаф «Учёба»
  await theme();
  await app.click(`[...document.querySelectorAll('.drawer')].find((d) => d.textContent.includes('Учёба'))`);
  await sleep(400);
  await still();
  await save(app, 'screenshot-3-day.png', 1280, 800);

  // 4. Быстрый переход Ctrl+K
  await app.click(`document.querySelector('.view-item')`);
  await app.key('k', { ctrl: true });
  await app.type('react');
  await sleep(400);
  await save(app, 'screenshot-4-search.png', 1280, 800);
  await app.key('Escape');
  await theme();

  // 5. Окно кнопки на панели — в рамке с подписью (активна обычная вкладка, чтобы её можно было сохранить)
  await sites[0].front();
  await app.eval('chrome.action.openPopup()');
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    target = (await b.targets()).find((t) => t.url.endsWith('/popup.html'));
    if (!target) await sleep(100);
  }
  const popup = await b.attach(target.targetId);
  await b.decorate(popup);
  await sleep(800);
  const metrics = await popup.eval('[document.documentElement.scrollWidth, document.documentElement.scrollHeight]');
  const menu = (await popup.send('Page.captureScreenshot', { format: 'png' })).data;
  await popup.click(`document.querySelector('#all')`);
  await sleep(500);
  const choose = (await popup.send('Page.captureScreenshot', { format: 'png' })).data;
  await popup.eval('window.close()').catch(() => {});
  console.log('popup', metrics);

  const room = `background: radial-gradient(900px 420px at 30% -80px, rgba(255,176,92,.18), transparent 70%), #17110d;`;
  await render(`
    <div style="${room} width:1280px; height:800px; display:flex; align-items:center; gap:70px; padding:0 90px; color:#f3e9d8; font-family:Inter;">
      <div style="flex:1">
        <div style="font:700 50px/1.12 Lora; letter-spacing:-.01em">Сохранить вкладку —<br>в два клика</div>
        <p style="margin:22px 0 0; font-size:21px; line-height:1.5; color:#d6c7ae">Нажмите значок «Полок» на панели Chrome, найдите книгу поиском и нажмите Enter. Недавние книги — первыми.</p>
      </div>
      <img src="data:image/png;base64,${menu}" style="width:300px; border-radius:14px; box-shadow:0 30px 60px rgba(0,0,0,.6), 0 0 0 1px rgba(201,162,76,.5); align-self:center; margin-top:-330px">
      <img src="data:image/png;base64,${choose}" style="width:330px; border-radius:14px; box-shadow:0 30px 60px rgba(0,0,0,.6), 0 0 0 1px rgba(201,162,76,.5); margin-left:-60px; margin-top:170px">
    </div>`, 'screenshot-5-popup.png', 1280, 800);

  // Плитки для витрины
  const spines = (h, w) => ['#7b2732', '#1f4275', '#1f5c46', '#946316', '#5c2b60', '#1c5f66', '#97432a']
    .map((c, i) => `<div style="width:${w + (i % 3) * 4}px; height:${h - (i % 4) * Math.round(h / 9)}px; background:linear-gradient(90deg, rgba(0,0,0,.35), ${c} 30%, ${c} 70%, rgba(0,0,0,.3)); border-radius:3px 3px 0 0; position:relative; box-shadow: inset 0 ${Math.round(h / 5)}px 0 -${Math.round(h / 5) - 2}px rgba(240,213,144,.7), inset 0 -${Math.round(h / 5)}px 0 -${Math.round(h / 5) - 2}px rgba(240,213,144,.7)"></div>`).join('');
  const wood = 'background: repeating-linear-gradient(91deg, rgba(255,255,255,.03) 0 2px, transparent 2px 9px), radial-gradient(600px 300px at 70% -40px, rgba(255,176,92,.22), transparent 70%), linear-gradient(180deg, #3c2618, #22160e);';
  const tile = (w, h, title, sub, scale, books = 110) => `
    <div style="${wood} width:${w}px; height:${h}px; position:relative; overflow:hidden; font-family:Inter; color:#f6ecd9;">
      <div style="position:absolute; left:${36 * scale}px; top:${34 * scale}px; display:flex; align-items:center; gap:${14 * scale}px">
        <img src="${icon}" style="width:${56 * scale}px; height:${56 * scale}px; border-radius:${12 * scale}px; box-shadow:0 4px 12px rgba(0,0,0,.5)">
        <div style="font:700 ${46 * scale}px/1 Lora">${title}</div>
      </div>
      <div style="position:absolute; left:${38 * scale}px; top:${106 * scale}px; width:${w * 0.55}px; font-size:${17 * scale}px; line-height:1.35; color:#e6d6b8">${sub}</div>
      <div style="position:absolute; right:${30 * scale}px; bottom:${26 * scale}px; display:flex; align-items:flex-end; gap:${4 * scale}px">${spines(books * scale, (books > 90 ? 22 : 17) * scale)}</div>
      <div style="position:absolute; right:${16 * scale}px; bottom:${12 * scale}px; width:${(books > 90 ? 230 : 170) * scale}px; height:${14 * scale}px; border-radius:3px; background:linear-gradient(180deg, #f0d590, #c9a24c 55%, #8a6a26); box-shadow:0 4px 8px rgba(0,0,0,.5)"></div>
    </div>`;
  await render(tile(440, 280, 'Полки', 'Вкладки<br>по полкам', 1, 78), 'promo-small.png', 440, 280);
  await render(tile(1400, 560, 'Полки', 'Домашняя библиотека для вкладок Chrome. Шкафы, книги, перетаскивание и быстрый поиск — данные остаются у вас в браузере.', 2.2), 'promo-marquee.png', 1400, 560);

  if (b.errors.length) console.log('page errors:', [...new Set(b.errors)]);
} finally {
  await b.stop();
}
