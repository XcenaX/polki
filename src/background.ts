// Сохранение из всплывающего окна идёт здесь: само окно может закрыться раньше, чем закроются вкладки.
import { INBOX, host, isSavable, makeBook, makeLink, siteName, uid } from './lib/model';
import { backupIfDue, writeBackup } from './lib/backup';
import { loadLibrary, openLibrary, rememberBook, saveLibrary } from './lib/storage';

interface StashMessage {
  type: 'stash';
  windowId: number;
  sectionId: string;
  bookId?: string;
  newShelf?: { name: string; icon: string; color: string }; // совет ИИ: создать шкаф
  onlyActive: boolean;
  close: boolean;
  bySite?: boolean; // разложить по книгам-сайтам (для окон с сотнями вкладок)
}

const SITE_MIN = 3; // сайт с таким числом вкладок получает свою книгу, остальные идут в «Разное»

function splitBySite(sectionId: string, links: ReturnType<typeof makeLink>[]) {
  const bySite = new Map<string, typeof links>();
  for (const l of links) {
    const key = host(l.url) || 'файл';
    bySite.set(key, [...(bySite.get(key) ?? []), l]);
  }
  const big = [...bySite].filter(([, v]) => v.length >= SITE_MIN).sort((a, b) => b[1].length - a[1].length);
  const rest = [...bySite].filter(([, v]) => v.length < SITE_MIN).flatMap(([, v]) => v);
  const books = big.map(([key, v]) => makeBook(sectionId, v, siteName(v[0].url) || key));
  if (rest.length) books.push(makeBook(sectionId, rest, 'Разное'));
  return books;
}

async function stash(message: StashMessage) {
  const all = await chrome.tabs.query({ windowId: message.windowId });
  const picked = all.filter((t) => isSavable(t.url) && !t.pinned && (!message.onlyActive || t.active));
  if (!picked.length) return { saved: 0, added: 0 };

  const lib = await loadLibrary();
  const links = picked.map((t) => makeLink(t.url!, t.title || t.url));
  const book = message.bookId ? lib.groups.find((g) => g.id === message.bookId) : undefined;
  let added = links.length;
  let target = book?.id;
  if (book) {
    const have = new Set(book.links.map((l) => l.url));
    const fresh = links.filter((l) => !have.has(l.url));
    book.links.push(...fresh);
    book.touched = Date.now();
    added = fresh.length;
  } else if (message.newShelf) {
    const sectionId = uid();
    lib.sections.push({ id: sectionId, name: message.newShelf.name, icon: message.newShelf.icon, color: message.newShelf.color, collapsed: false });
    const created = message.bySite ? splitBySite(sectionId, links) : [makeBook(sectionId, links)];
    lib.groups.push(...created);
    target = created[0].id;
  } else {
    const sectionId = lib.sections.some((s) => s.id === message.sectionId) ? message.sectionId : INBOX;
    const created = message.bySite ? splitBySite(sectionId, links) : [makeBook(sectionId, links)];
    lib.groups.unshift(...created);
    target = created[0].id;
  }
  await saveLibrary(lib);
  if (target) await rememberBook(target);

  if (message.close) {
    // Чтобы окно не закрылось целиком, оставляем в нём библиотеку.
    if (picked.length === all.length) {
      await chrome.tabs.create({ windowId: message.windowId, url: chrome.runtime.getURL('app.html') });
    }
    await chrome.tabs.remove(picked.map((t) => t.id!));
  }
  return { saved: picked.length, added };
}

// Сразу после установки открываем библиотеку: там встречает мини-гайд.
// При обновлении расширения сначала делаем резервную копию: именно обновления чаще всего теряют данные.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') void openLibrary();
  if (reason === 'update') void writeBackup('update');
});

// Резервные копии по расписанию: будильник раз в час проверяет, не пора ли.
chrome.alarms.create('backup', { periodInMinutes: 60, delayInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'backup') void backupIfDue();
});
chrome.runtime.onStartup.addListener(() => void backupIfDue());
// Для отладки и тестов: polkiBackup.backupIfDue() в консоли фонового скрипта.
(globalThis as Record<string, unknown>).polkiBackup = { backupIfDue, writeBackup };

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message?.type === 'backup-now') {
    writeBackup('manual').then(reply, (error: unknown) => reply({ ok: false, error: String(error) }));
    return true;
  }
  if (message?.type !== 'stash') return false;
  stash(message as StashMessage).then(reply, (error: unknown) => reply({ error: String((error as Error)?.message ?? error) }));
  return true;
});
