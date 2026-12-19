import fs from 'node:fs';
import path from 'node:path';
import { start, check, report, expect, sleep } from './harness.mjs';

const dist = process.argv[2];
const link = (id, url, title, note = '') => ({ id, url, title, note });
// Данные в формате первой версии: проверяем и перенос (иконки, цвета, обложки).
const seed = {
  version: 1,
  sections: [{ id: 'inbox', name: 'Неразобранное' }, { id: 'work', name: 'Работа' }, { id: 'fun', name: 'Досуг' }],
  groups: [
    { id: 'g1', sectionId: 'inbox', name: '', note: '', created: 1780000000000, links: [
      link('l1', 'https://docs.example.com/a', 'Alpha'), link('l2', 'https://mail.example.org/b', 'Bravo'), link('l3', 'https://docs.example.com/c', 'Charlie')] },
    { id: 'g2', sectionId: 'work', name: 'Отчёты', note: '', created: 1770000000000, links: [link('l4', 'https://example.net/d', 'Delta')] },
    { id: 'g3', sectionId: 'work', name: 'Очень длинное название книги, которое точно не помещается на обложку', note: 'заметка', created: 1760000000000, links: [
      link('l5', 'https://example.net/' + 'x'.repeat(300), 'Очень длинный заголовок ссылки '.repeat(6), 'и заметка к нему тоже длинная '.repeat(4))] },
    { id: 'g4', sectionId: 'fun', name: 'Кино', note: '', created: 1750000000000, links: [link('l6', 'https://example.net/e', 'Echo')] },
    { id: 'g5', sectionId: 'fun', name: 'Много', note: '', created: 1750000000000, links: Array.from({ length: 12 }, (_, i) => link(`m${i}`, `https://many.example.com/${i}`, `Many ${i}`)) },
  ],
};

const b = await start({ extensionSource: dist, seed });
const appUrl = `chrome-extension://${b.extId}/app.html`;
try {
  const app = await b.open(appUrl);
  await app.front();
  await sleep(600);

  const J = JSON.stringify;
  const q = (s) => `document.querySelector(${J(s)})`;
  const byText = (selector, text) => `[...document.querySelectorAll(${J(selector)})].find((n) => n.textContent.trim() === ${J(text)})`;
  const bookEl = (name) => `[...document.querySelectorAll('.stacks .book')].find((c) => c.querySelector('.cover .title')?.textContent === ${J(name)})`;
  const coverBtn = (name, label) => `${bookEl(name)}.querySelector('.cover button[aria-label=${J(label)}]')`;
  const entry = (text) => `[...document.querySelectorAll('.entry')].find((r) => r.querySelector('a').textContent === ${J(text)})`;
  const drawer = (name) => `[...document.querySelectorAll('.drawer')].find((l) => l.querySelector('.name')?.textContent === ${J(name)})`;
  const viewItem = (label) => `[...document.querySelectorAll('.view-item')].find((l) => l.querySelector('.label').textContent === ${J(label)})`;
  const plaque = (name) => `[...document.querySelectorAll('.plaque')].find((p) => p.querySelector('h2').textContent === ${J(name)})`;
  const byId = (id) => `document.querySelector('[data-book=${J(id)}]')`;
  const slot = (sectionId) => `document.querySelector('[data-case=${J(sectionId)}] .book-slot')`;
  const menuItem = (text) => `[...document.querySelectorAll('.menu-item')].find((n) => n.textContent.trim() === ${J(text)})`;
  const lib = () => app.eval(`chrome.storage.local.get('polki').then((r) => r.polki)`);
  const book = async (id) => (await lib()).groups.find((g) => g.id === id);
  const titles = async (id) => (await book(id)).links.map((l) => l.title);
  const sectionNames = async () => (await lib()).sections.map((s) => s.name);
  const dialogOpen = () => app.eval(`Boolean(document.querySelector('.dialog'))`);
  const books = () => app.eval(`[...document.querySelectorAll('.stacks .book .cover .title')].map((n) => n.textContent)`);
  const toast = () => app.eval(`document.querySelector('#toast-text')?.textContent ?? ''`);
  const undo = () => app.click(q('#undo'));
  // Окно выбора с поиском: напечатать запрос и нажать Enter.
  const choose = async (query) => {
    await sleep(250);
    await app.type(query);
    await sleep(250);
    await app.key('Enter');
    await sleep(300);
  };
  // инструменты живут на экране «Настройки»
  const tool = async (sel) => {
    await app.click(q('#view-settings'));
    await app.click(q(sel));
  };
  const choices = () => app.eval(`[...document.querySelectorAll('.chooser [cmdk-item]')].map((n) => n.textContent)`);

  // ---------- первый запуск: гайд и закрепление вкладки ----------
  const h2 = () => app.eval(`document.querySelector('.guide h2')?.textContent`);
  await check('guide opens on first run with the language step', async () => {
    const checked = await app.eval(`document.querySelector('#guide-lang-ru')?.getAttribute('aria-checked')`);
    expect([await h2(), checked], ['Выберите язык · Choose your language', 'true']);
  });
  await check('choosing English in the guide switches the whole UI and back', async () => {
    await app.click(q('#guide-lang-en'));
    const en = [await h2(), await app.eval(`document.querySelector('#guide-next').textContent`), await app.eval(`document.documentElement.lang`)];
    await app.click(q('#guide-lang-ru'));
    expect([...en, await h2()], ['Choose your language · Выберите язык', 'Next', 'en', 'Выберите язык · Choose your language']);
  });
  await check('guide steps forward and back', async () => {
    await app.click(q('#guide-next'));
    const first = await h2();
    await app.click(q('#guide-next'));
    const second = await h2();
    await app.click(byText('.guide button', 'Назад'));
    expect([first, ['Перенесём ваши вкладки?', 'Всё готово'].includes(second), await h2()], ['«Полки» — дом для ваших вкладок', true, '«Полки» — дом для ваших вкладок']);
  });
  await check('skip closes the guide', async () => {
    await app.click(q('#guide-skip'));
    expect(await app.eval(`Boolean(document.querySelector('.guide'))`), false);
  });
  await check('«Как пользоваться» reopens it, the last step closes it', async () => {
    await tool('#guide');
    await app.click(q('#guide-next'));
    await app.click(q('#guide-next'));
    const last = await app.eval(`document.querySelector('#guide-next').textContent`);
    await app.click(q(last === 'Начать' ? '#guide-next' : '#guide-skip'));
    expect([['Начать', 'Продолжить'].includes(last), await app.eval(`Boolean(document.querySelector('.guide'))`)], [true, false]);
  });
  await check('language card in Settings switches to English and back, and remembers it', async () => {
    await app.click(q('#view-settings'));
    await app.click(q('#lang-en'));
    const en = await app.eval(`document.querySelector('.settings-group h2').textContent`);
    const saved = await app.eval(`chrome.storage.local.get('lang').then((r) => r.lang)`);
    await app.click(q('#lang-ru'));
    const title = await app.eval(`document.querySelector('#lang-settings strong').textContent`);
    expect([en, saved, title, await app.eval(`document.querySelector('.settings-group h2').textContent`)], ['Safety', 'en', 'Language', 'Сохранность']);
  });
  await check('backup reminder comes first; «Не сейчас» hides it and shows the pin offer', async () => {
    const shown = await app.eval(`Boolean(document.querySelector('.backup-nudge'))`);
    const dot = await app.eval(`Boolean(document.querySelector('#view-settings .view-dot'))`);
    await app.click(q('#backup-later'));
    expect([shown, dot, await app.eval(`Boolean(document.querySelector('.backup-nudge'))`)], [true, true, false]);
  });
  await check('offer to pin the library tab, pinning works', async () => {
    const offered = await app.eval(`Boolean(document.querySelector('.pin-offer'))`);
    await app.click(q('#pin-tab'));
    await sleep(400);
    const pinned = await app.eval(`chrome.tabs.getCurrent().then((t) => t.pinned)`);
    expect([offered, pinned, await app.eval(`Boolean(document.querySelector('.pin-offer'))`)], [true, true, false]);
  });
  await check('«Контакты разработчика» shows Telegram @XcenaX and the repo', async () => {
    await tool('#contacts');
    const card = await app.eval(`[document.querySelector('.contacts h2')?.textContent, document.querySelector('#contact-telegram')?.href, document.querySelector('#contact-telegram')?.target, document.querySelector('#contact-repo')?.href, document.querySelector('#contact-boosty')?.href]`);
    await app.shot('t00-contacts.png');
    await app.key('Escape');
    await app.click(q('#view-all'));
    expect(card, ['Контакты разработчика', 'https://t.me/XcenaX', '_blank', 'https://github.com/XcenaX/polki', 'https://boosty.to/xcenax']);
  });
  await check('no brand subtitle under the logo', async () => expect(await app.eval(`document.querySelector('.brand').textContent.trim()`), 'Полки'));

  // ---------- перенос данных первой версии ----------
  await check('v1 data migrated: version, icons, colours, covers', async () => {
    const l = await lib();
    expect([l.version, l.sections.map((s) => s.icon), l.groups.every((g) => /^#[0-9a-f]{6}$/i.test(g.color)), Array.isArray(l.trash)], [2, ['📥', '🏢', '🎮'], true, true]);
  });
  await check('auto title for unnamed book', async () => expect((await books())[0], 'Example'));
  await check('all books on a shelf have equal height', async () =>
    expect(await app.eval(`new Set([...document.querySelectorAll('.stacks .book')].map((b) => Math.round(b.getBoundingClientRect().height))).size`), 1));
  await check('at most three books in a row, each wide enough for titles', async () => {
    const [columns, width] = await app.eval(`(() => {
      const books = [...document.querySelectorAll('.stacks .book')];
      return [new Set(books.map((b) => Math.round(b.getBoundingClientRect().left))).size, Math.round(books[0].getBoundingClientRect().width)];
    })()`);
    expect([columns <= 3, width >= 290], [true, true]);
  });
  await check('link title gets more room than the site address', async () =>
    expect(await app.eval(`[...document.querySelectorAll('.entry .line')].filter((l) => {
      const a = l.querySelector('a').getBoundingClientRect().width, h = l.querySelector('.host').getBoundingClientRect().width;
      return a + 1 < Math.min(l.querySelector('a').scrollWidth, h);
    }).map((l) => l.querySelector('a').textContent.slice(0, 20) + ' ' + Math.round(l.querySelector('a').getBoundingClientRect().width) + '/' + Math.round(l.querySelector('.host').getBoundingClientRect().width))`), []));
  await check('long titles do not overflow the book', async () =>
    app.eval(`[...document.querySelectorAll('.stacks .book')].every((b) => b.scrollWidth <= b.clientWidth + 1)`));
  await check('12 links scroll inside the book, not stretch it', async () =>
    app.eval(`(() => { const t = ${bookEl('Много')}.querySelector('.toc'); return t.scrollHeight > t.clientHeight; })()`));
  await app.shot('t01-start.png');

  // ---------- шкафы ----------
  await check('new section via dialog with icon and colour', async () => {
    await app.click(q('#add-section'));
    await app.type('Проекты');
    await app.click(byText('.emoji-grid .emoji', '🎓'));
    await app.click(`document.querySelectorAll('.dialog .swatch')[3]`);
    await app.click(byText('.dialog button', 'Готово'));
    const s = (await lib()).sections.at(-1);
    expect([s.name, s.icon, s.color, await dialogOpen()], ['Проекты', '🎓', '#9b72e8', false]);
  });
  await check('new section opens its own view', async () => expect(await app.eval(`document.querySelector('.drawer.open .name')?.textContent`), 'Проекты'));
  await check('Enter in the name field saves', async () => {
    await app.click(q('#add-section'));
    await app.type('Черновик');
    await app.key('Enter');
    expect([await dialogOpen(), (await sectionNames()).at(-1)], [false, 'Черновик']);
  });
  await check('Escape and Cancel do not create', async () => {
    await app.click(q('#add-section'));
    await app.type('Лишний');
    await app.key('Escape');
    await app.click(q('#add-section'));
    await app.type('Лишний');
    await app.click(byText('.dialog button', 'Отмена'));
    expect([(await sectionNames()).length, await dialogOpen()], [5, false]);
  });
  await check('empty name is not saved', async () => {
    await app.click(q('#add-section'));
    await app.key('Enter');
    const open = await dialogOpen();
    await app.key('Escape');
    expect([open, (await sectionNames()).length], [true, 5]);
  });
  await check('edit section from drawer pencil', async () => {
    await app.click(`${drawer('Черновик')}.querySelector('.drawer-edit')`);
    await app.key('a', { ctrl: true });
    await app.type('Черновик 2');
    await app.click(byText('.emoji-grid .emoji', '💡'));
    await app.click(byText('.dialog button', 'Готово'));
    const s = (await lib()).sections.at(-1);
    expect([s.name, s.icon], ['Черновик 2', '💡']);
  });
  await check('delete section asks once, archives it with its books, undo restores', async () => {
    await app.click(`${drawer('Досуг')}.querySelector('.drawer-edit')`);
    await app.click(q('#dialog-danger'));
    const asked = await app.eval(`document.querySelector('.delete-section h2')?.textContent`);
    const buttons = await app.eval(`[...document.querySelectorAll('.delete-section button')].map((n) => n.textContent.trim())`);
    await app.click(q('.delete-section button[type=submit]'));
    const gone = [(await sectionNames()).includes('Досуг'), (await lib()).groups.some((g) => g.id === 'g4')];
    await undo();
    expect([asked, buttons, gone, (await book('g4')).sectionId, (await sectionNames()).includes('Досуг')], ['Удалить шкаф «Досуг»?', ['Удалить', 'Отмена'], [false, false], 'fun', true]);
  });
  await check('shelf menu «Удалить шкаф» archives it with its books, undo restores', async () => {
    await app.click(viewItem('Вся библиотека'));
    const caseMenu = (id) => `document.querySelector('[data-case="${id}"] .case-menu')`;
    await app.click(caseMenu('fun'));
    await app.click(menuItem('Удалить шкаф'));
    await app.click(q('.delete-section button[type=submit]'));
    const l = await lib();
    const gone = [l.sections.some((s) => s.id === 'fun'), l.groups.some((g) => g.sectionId === 'fun'), l.trash.length];
    await undo();
    const back = await lib();
    expect([gone, back.sections.some((s) => s.id === 'fun'), back.groups.filter((g) => g.sectionId === 'fun').length, back.trash.length], [[false, false, 2], true, 2, 0]);
  });
  await check('inbox shelf menu has no «Удалить шкаф»', async () => {
    await app.click(viewItem('Вся библиотека'));
    await app.click(`document.querySelector('[data-case="inbox"] .case-menu')`);
    const items = await app.eval(`[...document.querySelectorAll('.menu-item')].map((n) => n.textContent.trim())`);
    await app.key('Escape');
    expect(items.includes('Удалить шкаф'), false);
  });
  await check('inbox cannot be removed', async () => {
    await app.click(`${drawer('Неразобранное')}.querySelector('.drawer-edit')`);
    const has = await app.eval(`Boolean(document.querySelector('#dialog-danger'))`);
    await app.key('Escape');
    expect(has, false);
  });
  await check('drawer click switches view', async () => {
    await app.click(`${drawer('Досуг')}.querySelector('.name')`);
    const seen = await books();
    await app.click(viewItem('Вся библиотека'));
    expect(seen, ['Кино', 'Много']);
  });
  await check('click on the plaque folds and unfolds the shelf, no arrow button', async () => {
    const arrow = await app.eval(`Boolean(document.querySelector('.case-head .fold'))`);
    await app.click(`${plaque('Досуг')}.querySelector('h2')`);
    const hidden = await app.eval(`!document.querySelector('[data-case="fun"] .shelf')`);
    const stored = (await lib()).sections.find((s) => s.id === 'fun').collapsed;
    await app.click(`${plaque('Досуг')}.querySelector('h2')`);
    expect([arrow, hidden, stored, await app.eval(`Boolean(document.querySelector('[data-case="fun"] .shelf'))`)], [false, true, true, true]);
  });
  await check('shelf menu «Показать только этот шкаф» opens it', async () => {
    await app.click(`document.querySelector('[data-case="work"] .case-menu')`);
    await app.click(menuItem('Показать только этот шкаф'));
    const title = await app.eval(`document.querySelector('.heading h1').textContent`);
    await app.click(viewItem('Вся библиотека'));
    expect(title.includes('Работа'), true);
  });
  await check('drag drawer up in the catalog', async () => {
    await app.drag(drawer('Досуг'), drawer('Работа'));
    expect((await sectionNames()).slice(0, 3), ['Неразобранное', 'Досуг', 'Работа']);
  });
  await check('drag drawer down in the catalog', async () => {
    await app.drag(drawer('Досуг'), drawer('Проекты'));
    expect(await sectionNames(), ['Неразобранное', 'Работа', 'Проекты', 'Досуг', 'Черновик 2']);
  });
  await check('drag a case by its plaque', async () => {
    await app.drag(plaque('Досуг'), plaque('Работа'), { dy: 0.5 });
    // после перетаскивания шкаф не должен свернуться от «щелчка»
    expect([(await sectionNames()).slice(0, 3), (await lib()).sections.some((s) => s.collapsed)], [['Неразобранное', 'Досуг', 'Работа'], false]);
  });

  // ---------- книги ----------
  await check('rename book inline with Enter', async () => {
    await app.click(`${bookEl('Отчёты')}.querySelector('.title')`);
    await app.key('a', { ctrl: true });
    await app.type('Отчёты 2026');
    await app.key('Enter');
    expect((await book('g2')).name, 'Отчёты 2026');
  });
  await check('rename cancelled with Escape', async () => {
    await app.click(`${bookEl('Кино')}.querySelector('.title')`);
    await app.type('zzz');
    await app.key('Escape');
    expect((await book('g4')).name, 'Кино');
  });
  await check('rename then click elsewhere saves and the click works', async () => {
    await app.click(`${bookEl('Кино')}.querySelector('.title')`);
    await app.key('a', { ctrl: true });
    await app.type('Фильмы');
    await app.click(q('#add-section'));
    const open = await dialogOpen();
    if (open) await app.key('Escape');
    expect([(await book('g4')).name, open], ['Фильмы', true]);
  });
  await check('bookmark ribbon toggles and shows', async () => {
    await app.click(coverBtn('Много', 'В закладки'));
    const pinned = (await book('g5')).pinned;
    const ribbon = await app.eval(`Boolean(${bookEl('Много')}.querySelector('.ribbon'))`);
    expect([pinned, ribbon], [true, true]);
  });
  await check('sidebar has no Закладки and Пылятся, archive is called Архив', async () =>
    expect(await app.eval(`[...document.querySelectorAll('.views .view-item .label')].map((n) => n.textContent)`), ['Вся библиотека', 'Архив', 'Настройки']));
  await check('drag a book onto Архив archives it, undo returns it', async () => {
    await app.drag(`${bookEl('Фильмы')}.querySelector('.cover-meta')`, viewItem('Архив'));
    const archived = !(await lib()).groups.some((g) => g.id === 'g4') && (await lib()).trash.length === 1;
    await undo();
    expect([archived, (await lib()).groups.some((g) => g.id === 'g4')], [true, true]);
  });
  await check('unpin via the book menu', async () => {
    await app.click(coverBtn('Много', 'Ещё'));
    await app.click(menuItem('Убрать закладку'));
    expect((await book('g5')).pinned, false);
  });
  await check('book dialog: cover colour, shelf, note', async () => {
    await app.click(coverBtn('Отчёты 2026', 'Ещё'));
    await app.click(menuItem('Обложка, раздел, заметка…'));
    await app.click(`document.querySelectorAll('.dialog .swatches.covers .swatch')[0]`);
    await app.eval(`(() => { const s = document.querySelector('.dialog select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'inbox'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await app.click(`document.querySelector('.dialog textarea')`);
    await app.type('сдать до пятницы');
    await app.click(byText('.dialog button', 'Готово'));
    const g = await book('g2');
    expect([g.color, g.sectionId, g.note], ['#7b2732', 'inbox', 'сдать до пятницы']);
  });
  await check('note is shown on the book', async () => expect(await app.eval(`${bookEl('Отчёты 2026')}.querySelector('.book-note')?.textContent`), 'сдать до пятницы'));
  await check('new book from the shelf slot', async () => {
    await app.click(slot('work'));
    await app.type('Сессия');
    await app.key('Enter');
    await sleep(1200); // книга подсвечивается и плавно прокручивается в поле зрения
    const g = (await lib()).groups.find((x) => x.name === 'Сессия');
    expect([g?.sectionId, await app.eval(`Boolean(document.querySelector('.book.flash'))`)], ['work', true]);
  });
  await check('archive a book from its menu and bring it back from Архив', async () => {
    await app.click(coverBtn('Сессия', 'Ещё'));
    await app.click(menuItem('Убрать в архив'));
    const gone = !(await lib()).groups.some((g) => g.name === 'Сессия');
    await app.click(viewItem('Архив'));
    const heading = await app.eval(`document.querySelector('.heading h1').textContent`);
    await app.click(`[...document.querySelectorAll('.trash-item')].find((n) => n.textContent.includes('Сессия')).querySelector('.btn')`);
    await app.click(viewItem('Вся библиотека'));
    expect([gone, heading.includes('Архив'), (await lib()).groups.some((g) => g.name === 'Сессия'), (await lib()).trash.length], [true, true, true, 0]);
  });

  // ---------- ссылки ----------
  await check('edit link title, address and note', async () => {
    await app.click(`${entry('Bravo')}.querySelector('button[aria-label="Название и заметка"]')`);
    await app.key('a', { ctrl: true });
    await app.type('Bravo new');
    await app.key('Tab');
    await app.key('Tab');
    await app.type('моя заметка');
    await app.click(byText('.dialog button', 'Готово'));
    const l = (await book('g1')).links[1];
    expect([l.title, l.note, l.url], ['Bravo new', 'моя заметка', 'https://mail.example.org/b']);
  });
  await check('javascript: address is refused', async () => {
    await app.click(`${entry('Alpha')}.querySelector('button[aria-label="Название и заметка"]')`);
    await app.key('Tab');
    await app.key('a', { ctrl: true });
    await app.type('javascript:alert(1)');
    await app.key('Enter');
    const still = await dialogOpen();
    await app.key('Escape');
    expect([still, (await book('g1')).links[0].url], [true, 'https://docs.example.com/a']);
  });
  await check('remove link goes to Архив, undo restores', async () => {
    await app.click(`${entry('Charlie')}.querySelector('button[aria-label="Убрать ссылку"]')`);
    const after = (await titles('g1')).length;
    const inTrash = (await lib()).trash.length;
    await undo();
    expect([after, inTrash, (await titles('g1')).length], [2, 1, 3]);
  });
  await check('clicking a link opens a tab and marks it opened', async () => {
    const before = (await b.targets()).filter((t) => t.type === 'page').length;
    await app.click(`${entry('Delta')}.querySelector('a')`);
    await sleep(500);
    const after = (await b.targets()).filter((t) => t.type === 'page').length;
    await app.front();
    expect([after - before, Boolean((await book('g2')).links[0].opened)], [1, true]);
  });

  // ---------- перетаскивание ссылок и книг ----------
  await check('drag link up inside a book', async () => {
    await app.drag(entry('Charlie'), entry('Alpha'));
    expect(await titles('g1'), ['Charlie', 'Alpha', 'Bravo new']);
  });
  await check('drag link down inside a book', async () => {
    await app.drag(entry('Charlie'), entry('Bravo new'));
    expect(await titles('g1'), ['Alpha', 'Bravo new', 'Charlie']);
  });
  await check('drag link into another book (on its pages)', async () => {
    await app.drag(entry('Charlie'), `${byId('g4')}.querySelector('.toc')`, { dy: 0.8 });
    expect([await titles('g1'), await titles('g4')], [['Alpha', 'Bravo new'], ['Echo', 'Charlie']]);
  });
  await check('drag link before a link of another book', async () => {
    await app.drag(entry('Charlie'), entry('Delta'));
    expect(await titles('g2'), ['Charlie', 'Delta']);
  });
  await check('drag link onto a drawer makes a new book there', async () => {
    await app.drag(entry('Charlie'), drawer('Проекты'));
    const l = await lib();
    expect(l.groups.filter((g) => g.sectionId === l.sections.find((s) => s.name === 'Проекты').id).map((g) => g.links.map((x) => x.title)), [['Charlie']]);
  });
  await check('drag book onto another shelf', async () => {
    await app.drag(`${byId('g4')}.querySelector('.cover-meta')`, `${byId('g3')}.querySelector('.toc')`);
    expect((await book('g4')).sectionId, 'work');
  });
  await check('drag book onto a neighbour takes its place', async () => {
    const order = async () => (await lib()).groups.filter((g) => g.sectionId === 'work').map((g) => g.id);
    const before = await order();
    const other = before.find((id) => id !== 'g4');
    await app.drag(`${byId('g4')}.querySelector('.cover-meta')`, `${byId(other)}.querySelector('.toc')`);
    const wanted = [...before];
    wanted.splice(wanted.indexOf('g4'), 1);
    wanted.splice(before.indexOf(other), 0, 'g4');
    expect(await order(), wanted);
  });
  await check('drag book to the new-book slot of a shelf', async () => {
    await app.drag(`${byId('g4')}.querySelector('.cover-meta')`, slot('fun'));
    const l = await lib();
    expect([l.groups.find((g) => g.id === 'g4').sectionId, l.groups.filter((g) => g.sectionId === 'fun').at(-1).id], ['fun', 'g4']);
  });
  await check('drag book onto a drawer', async () => {
    await app.drag(`${byId('g4')}.querySelector('.cover-meta')`, drawer('Черновик 2'));
    const l = await lib();
    expect((await book('g4')).sectionId, l.sections.find((s) => s.name === 'Черновик 2').id);
  });

  // ---------- поиск и Ctrl+K ----------
  await check('slash focuses search; search filters books and links', async () => {
    await app.click(q('.heading'));
    await app.key('/');
    await app.type('echo');
    expect(await books(), ['Фильмы']);
  });
  await check('search finds by note, Escape clears', async () => {
    await app.key('a', { ctrl: true });
    await app.type('моя заметка');
    const found = await books();
    await app.key('Escape');
    expect([found, await app.eval(`document.querySelector('#search').value`)], [['Example'], '']);
  });
  await check('nothing found message', async () => {
    await app.click(q('#search'));
    await app.type('qqqqqq');
    const text = await app.eval(`document.querySelector('.empty strong')?.textContent`);
    await app.key('Escape');
    expect(text, 'Ничего не нашлось');
  });
  await check('Ctrl+K jumps to a book', async () => {
    await app.click(q('.heading'));
    await app.key('k', { ctrl: true });
    await app.type('книга отчёты');
    await sleep(200);
    const shown = await app.eval(`[...document.querySelectorAll('[cmdk-item]')].map((n) => n.textContent)`);
    await app.key('Enter');
    await sleep(400);
    const flashed = await app.eval(`Boolean(document.querySelector('.book.flash'))`);
    expect([shown.length, shown[0].startsWith('Отчёты 2026'), flashed], [1, true, true]);
  });
  await check('Ctrl+K action opens the desk', async () => {
    const closed = await app.eval(`!document.querySelector('.desk')`);
    await app.key('k', { ctrl: true });
    await app.type('стол');
    await app.key('Enter');
    expect([closed, await app.eval(`Boolean(document.querySelector('.desk'))`)], [true, true]);
  });

  // ---------- стол ----------
  const one = await b.open(b.site + 'one');
  await b.open(b.site + 'two');
  await b.open(b.site + 'three');
  await app.front();
  await sleep(500);
  const slip = (title) => `[...document.querySelectorAll('.slip')].find((r) => r.querySelector('.slip-title').textContent === ${J(title)})`;
  const slipNames = () => app.eval(`[...document.querySelectorAll('.slip-title')].map((n) => n.textContent)`);

  await check('desk lists open tabs, not the library itself', async () => {
    const names = await slipNames();
    expect([['Page one', 'Page two', 'Page three'].every((n) => names.includes(n)), names.includes('Полки')], [true, false]);
  });
  await check('badge counts open tabs', async () => expect(Number(await app.eval(`document.querySelector('#open-count').textContent`)), (await slipNames()).length));
  await check('desk has no target picker, checkbox or footer text', async () =>
    expect(await app.eval(`[document.querySelector('#target'), document.querySelector('#close-added'), document.querySelector('.desk .hint')].every((n) => !n)`), true));
  await check('click on a slip asks where to put it; search finds the book', async () => {
    await app.click(slip('Page one'));
    const asked = await app.eval(`document.querySelector('.chooser h2')?.textContent`);
    await choose('отчёты');
    expect([asked, (await titles('g2')).at(-1), await dialogOpen()], ['Куда поставить?', 'Page one', false]);
  });
  await check('recent book is offered first', async () => {
    await app.click(slip('Page two'));
    await sleep(250);
    const first = (await choices())[0];
    await app.key('Escape');
    expect(first.startsWith('Отчёты 2026'), true);
  });
  await check('same tab twice is refused', async () => {
    const n = (await titles('g2')).length;
    await app.click(slip('Page one'));
    await choose('отчёты');
    expect([(await titles('g2')).length, await toast()], [n, 'Эта вкладка уже есть в книге']);
  });
  await check('search shows only matching books, nothing found message', async () => {
    await app.click(slip('Page two'));
    await sleep(250);
    await app.type('фильмы');
    await sleep(250);
    const found = await choices();
    await app.key('a', { ctrl: true });
    await app.type('zzzzzz');
    await sleep(250);
    const empty = await app.eval(`document.querySelector('.chooser [cmdk-empty]')?.textContent`);
    await app.key('Escape');
    expect([found.length, found[0]?.startsWith('Фильмы'), empty], [1, true, 'Ничего не нашлось']);
  });
  await check('«Добавить вкладку» on a book lists open tabs with search', async () => {
    await app.click(`${byId('g4')}.querySelector('.add-slot')`);
    const title = await app.eval(`document.querySelector('.chooser h2')?.textContent`);
    await choose('three');
    expect([title, (await titles('g4')).at(-1)], ['Добавить в «Фильмы»', 'Page three']);
  });
  await check('tab already in the book is marked in the picker', async () => {
    await app.click(`${byId('g4')}.querySelector('.add-slot')`);
    await sleep(250);
    const marked = await app.eval(`[...document.querySelectorAll('.chooser [cmdk-item]')].find((n) => n.textContent.includes('Page three'))?.textContent.includes('уже в книге')`);
    await app.key('Escape');
    expect(marked, true);
  });
  await check('saved mark on slip', async () => app.eval(`Boolean(${slip('Page one')}.querySelector('.saved'))`));
  await check('desk filter', async () => {
    await app.click(q('#tab-filter'));
    await app.type('two');
    const names = await slipNames();
    await app.key('a', { ctrl: true });
    await app.key('Backspace');
    expect(names, ['Page two']);
  });
  await check('drag slip onto a book', async () => {
    await app.drag(slip('Page two'), `${byId('g1')}.querySelector('.toc')`, { dy: 0.85 });
    expect((await titles('g1')).at(-1), 'Page two');
  });
  await check('drag slip before a link', async () => {
    await app.drag(slip('Page three'), entry('Alpha'));
    expect((await titles('g1'))[0], 'Page three');
  });
  await check('drag slip onto a shelf slot makes a new book', async () => {
    const n = (await lib()).groups.length;
    await app.drag(slip('Page three'), slot('fun'));
    const l = await lib();
    expect([l.groups.length, l.groups[0].sectionId, l.groups[0].links[0].title], [n + 1, 'fun', 'Page three']);
  });
  await check('slip into a new book of a chosen shelf', async () => {
    const n = (await lib()).groups.length;
    await app.click(slip('Page one'));
    await choose('новая книга досуг');
    const l = await lib();
    expect([l.groups.length, l.groups[0].sectionId, l.groups[0].links.map((x) => x.title)], [n + 1, 'fun', ['Page one']]);
  });
  await check('"Все в книгу" puts every tab of the window into the chosen book', async () => {
    const listed = (await slipNames()).length;
    await app.click(byText('.window-head button', 'Все в книгу'));
    const what = await app.eval(`document.querySelector('.chooser-what')?.textContent`);
    await choose('новая книга неразобранное');
    expect([what.includes(String(listed)), (await lib()).groups[0].links.length], [true, listed]);
  });
  await check('new tab appears on the desk, closed one disappears', async () => {
    const extra = await b.open(b.site + 'late');
    await app.front();
    await sleep(600);
    const shown = (await slipNames()).includes('Page late');
    await b.send('Target.closeTarget', { targetId: extra.targetId });
    await sleep(700);
    expect([shown, (await slipNames()).includes('Page late')], [true, false]);
  });
  await app.shot('t02-desk.png');

  // ---------- открыть всё, пыль, тема ----------
  await check('open all asks first when more than 15', async () => {
    await tool('#import');
    await app.type(Array.from({ length: 16 }, (_, i) => `${b.site}m${i} | M${i}`).join('\n'));
    await app.click(byText('.dialog button', 'Добавить'));
    const count = async () => (await b.targets()).filter((t) => t.type === 'page').length;
    const before = await count();
    const id = (await lib()).groups[0].id;
    await app.click(`document.querySelector('[data-book="${id}"] .cover button[aria-label="Открыть все"]')`);
    const asked = await dialogOpen();
    await app.click(byText('.dialog button', 'Отмена'));
    expect([asked, await count()], [true, before]);
  });
  await check('open all opens every link of a small book', async () => {
    const count = async () => (await b.targets()).filter((t) => t.type === 'page').length;
    const before = await count();
    const size = (await book('g1')).links.length;
    await app.click(`${byId('g1')}.querySelector('.cover button[aria-label="Открыть все"]')`);
    await sleep(900);
    await app.front();
    expect((await count()) - before, size);
  });
  await check('theme switch persists after reload', async () => {
    const before = await app.eval(`document.documentElement.dataset.theme`);
    await tool('#theme');
    const now = await app.eval(`document.documentElement.dataset.theme`);
    await app.send('Page.reload');
    await sleep(1200);
    expect([now !== before, await app.eval(`document.documentElement.dataset.theme`)], [true, now]);
  });
  await check('desk stays open after reload', async () => app.eval(`Boolean(document.querySelector('.desk'))`));
  await check('guide does not come back after reload', async () => expect(await app.eval(`Boolean(document.querySelector('.guide'))`), false));
  await check('«Что нового» shows once after an update from an older version', async () => {
    await app.eval(`chrome.storage.local.set({ seenVersion: '2.2.1' })`);
    await app.send('Page.reload');
    await sleep(1200);
    const title = await app.eval(`document.querySelector('#whats-new h2')?.textContent`);
    await app.click(q('#news-ok'));
    await app.send('Page.reload');
    await sleep(1200);
    expect([title?.startsWith('Что нового в «Полках» 2.3'), await app.eval(`Boolean(document.querySelector('#whats-new'))`)], [true, false]);
  });
  await app.shot('t03-theme.png');
  await app.click(q('#close-desk'));

  // ---------- копия и импорт ----------
  let backup;
  await check('download a copy', async () => {
    await tool('#export');
    await sleep(1000);
    backup = path.join(b.downloads, fs.readdirSync(b.downloads)[0]);
    expect(JSON.parse(fs.readFileSync(backup, 'utf8')).groups.length, (await lib()).groups.length);
  });
  await check('import OneTab text, javascript: dropped', async () => {
    const n = (await lib()).groups.length;
    await tool('#import');
    await app.type('https://a.example.com/ | A | with bar\nhttps://b.example.com/ | B\n\njavascript:alert(1) | bad\n\nhttps://c.example.com/ | C');
    await app.click(byText('.dialog button', 'Добавить'));
    const l = await lib();
    expect([l.groups.length - n, l.groups[0].links.map((x) => x.title)], [2, ['A | with bar', 'B']]);
  });
  const chooseFile = async (file) => {
    await tool('#import');
    const { root } = await app.send('DOM.getDocument', { depth: -1, pierce: true });
    const { nodeId } = await app.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' });
    await app.send('DOM.setFileInputFiles', { nodeId, files: [file] });
    await sleep(700);
  };
  await check('restore from the copy, undo', async () => {
    const now = (await lib()).groups.length;
    const saved = JSON.parse(fs.readFileSync(backup, 'utf8')).groups.length;
    await chooseFile(backup);
    const restored = (await lib()).groups.length;
    await undo();
    expect([restored, (await lib()).groups.length], [saved, now]);
  });
  await check('broken file is reported, library intact', async () => {
    const n = (await lib()).groups.length;
    const bad = path.join(b.downloads, 'bad.json');
    fs.writeFileSync(bad, '{oops');
    await chooseFile(bad);
    expect([(await lib()).groups.length, (await toast()).startsWith('Не удалось')], [n, true]);
  });

  // ---------- вторая вкладка и всплывающее окно ----------
  await check('second library tab follows changes', async () => {
    const second = await b.open(appUrl);
    await app.front();
    await app.click(q('#view-all'));
    await app.click(`${bookEl('Отчёты 2026')}.querySelector('.title')`);
    await app.key('a', { ctrl: true });
    await app.type('Синхро');
    await app.key('Enter');
    await sleep(500);
    const seen = await second.eval(`[...document.querySelectorAll('.book .title')].some((n) => n.textContent === 'Синхро')`);
    await b.send('Target.closeTarget', { targetId: second.targetId });
    expect(seen, true);
  });
  const openPopup = async () => {
    await app.eval(`chrome.action.openPopup()`);
    let target;
    for (let i = 0; i < 40 && !target; i++) {
      target = (await b.targets()).find((t) => t.url.endsWith('/popup.html'));
      if (!target) await sleep(100);
    }
    const page = await b.attach(target.targetId);
    await b.decorate(page);
    await sleep(700);
    return page;
  };
  const closePopup = async (popup) => { await popup.eval('window.close()').catch(() => {}); await sleep(300); };
  await check('popup shows three buttons and no pickers until you press save', async () => {
    await one.front();
    const popup = await openPopup();
    await popup.shot('t04-popup.png');
    const state = await popup.eval(`[['one', 'all', 'open'].every((id) => document.getElementById(id)), document.querySelectorAll('select, input').length]`);
    await closePopup(popup);
    expect(state, [true, 0]);
  });
  await check('popup: save this tab → search the book → Enter', async () => {
    await one.front();
    const popup = await openPopup();
    await popup.click(q('#one'));
    const asked = await popup.eval(`document.querySelector('.choose-head strong')?.textContent`);
    await popup.type('синхро');
    await sleep(250);
    await popup.key('Enter');
    await sleep(800);
    const status = await popup.eval(`document.querySelector('#status')?.textContent`);
    await closePopup(popup);
    // Page one уже есть в книге — второй раз не добавится.
    expect([asked, status], ['Куда поставить?', 'Эти вкладки уже стоят в этой книге']);
  });
  await check('popup: back arrow returns to the three buttons', async () => {
    await one.front();
    const popup = await openPopup();
    await popup.click(q('#all'));
    await popup.click(q('#back'));
    const buttons = await popup.eval(`Boolean(document.getElementById('open'))`);
    await closePopup(popup);
    expect(buttons, true);
  });
  await check('popup saves the whole window into a new book and closes tabs', async () => {
    await b.open(b.site + 'pinned');
    await b.open(b.site + 'loose');
    await app.eval(`chrome.tabs.query({}).then((all) => chrome.tabs.update(all.find((t) => t.url.endsWith('/pinned')).id, { pinned: true }))`);
    await one.front();
    const popup = await openPopup();
    await popup.click(q('#all'));
    await popup.click(q('#close'));
    await popup.click(q('[cmdk-input]'));
    await popup.type('новая книга досуг');
    await sleep(250);
    await popup.key('Enter');
    await sleep(1500);
    const l = await lib();
    const urls = l.groups[0].links.map((x) => x.url);
    const pages = (await b.targets()).filter((t) => t.type === 'page' && !t.url.endsWith('/popup.html'));
    expect([l.groups[0].sectionId, urls.some((u) => u.endsWith('/loose')), urls.some((u) => u.endsWith('/pinned')),
      pages.some((t) => t.url.endsWith('/loose')), pages.some((t) => t.url.endsWith('/pinned')), pages.some((t) => t.url === appUrl)],
      ['fun', true, false, false, true, true]);
  });
  await check('popup «Открыть библиотеку» switches to the open library tab', async () => {
    const libraries = async () => (await b.targets()).filter((x) => x.type === 'page' && x.url.startsWith(appUrl)).length;
    const before = await libraries();
    const popup = await openPopup();
    await popup.click(q('#open')).catch(() => {});
    await sleep(600);
    expect(await libraries(), before);
  });
  await check('library page updated after popup save', async () => {
    await app.front();
    await sleep(300);
    expect(await app.eval(`document.querySelectorAll('.stacks .book').length`), (await lib()).groups.length);
  });

  // ---------- узкое окно ----------
  await check('narrow window: nothing sticks out', async () => {
    await app.click(q('#toggle-desk'));
    await app.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false });
    await sleep(500);
    await app.shot('t05-narrow.png');
    const ok = await app.eval(`(() => { const t = document.querySelector('.topbar'); const s = document.querySelector('.stacks');
      return [document.body.scrollWidth <= innerWidth, t.scrollWidth <= t.clientWidth + 1, s.scrollWidth <= s.clientWidth + 1, document.querySelector('#search').getBoundingClientRect().width >= 200]; })()`);
    await app.send('Emulation.clearDeviceMetricsOverride');
    expect(ok, [true, true, true, true]);
  });

  report(b.errors);
} catch (error) {
  console.log('harness stopped:', error.stack);
  report(b.errors);
} finally {
  await b.stop();
}
