// Сохранение из всплывающего окна идёт здесь: само окно может закрыться раньше, чем закроются вкладки.
import { INBOX, isSavable, makeBook, makeLink, uid } from './lib/model';
import { backupIfDue, writeBackup } from './lib/backup';
import { loadLibrary, openLibrary, rememberBook, saveLibrary } from './lib/storage';
import { detectLang, setLang, type Lang } from './lib/i18n';

// Язык фонового скрипта: тот, что выбран в библиотеке (ключ lang), иначе язык браузера.
// Читаем перед каждым действием с текстом: окна интерфейса могли сменить язык, пока скрипт спал.
async function syncLang() {
  const stored = (await chrome.storage.local.get('lang')).lang as Lang | undefined;
  setLang(stored === 'ru' || stored === 'en' ? stored : detectLang());
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'lang' in changes) void syncLang();
});
void syncLang();

interface StashMessage {
  type: 'stash';
  windowId: number;
  sectionId: string;
  bookId?: string;
  newShelf?: { name: string; icon: string; color: string }; // совет ИИ: создать шкаф
  onlyActive: boolean;
  close: boolean;
}

async function stash(message: StashMessage) {
  const all = await chrome.tabs.query({ windowId: message.windowId });
  const picked = all.filter((t) => isSavable(t.url) && !t.pinned && (!message.onlyActive || t.active));
  if (!picked.length) return { saved: 0, added: 0 };

  await syncLang();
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
    const created = makeBook(sectionId, links);
    lib.groups.push(created);
    target = created.id;
  } else {
    const sectionId = lib.sections.some((s) => s.id === message.sectionId) ? message.sectionId : INBOX;
    const created = makeBook(sectionId, links);
    lib.groups.unshift(created);
    target = created.id;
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
  if (reason === 'update') void syncLang().then(() => writeBackup('update'));
});

// Резервные копии по расписанию: будильник раз в час проверяет, не пора ли.
chrome.alarms.create('backup', { periodInMinutes: 60, delayInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'backup') void syncLang().then(backupIfDue);
});
chrome.runtime.onStartup.addListener(() => void syncLang().then(backupIfDue));
// Для отладки и тестов: polkiBackup.backupIfDue() в консоли фонового скрипта.
(globalThis as Record<string, unknown>).polkiBackup = { backupIfDue, writeBackup };

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message?.type === 'backup-now') {
    syncLang().then(() => writeBackup('manual')).then(reply,(error: unknown) => reply({ ok: false, error: String(error) }));
    return true;
  }
  if (message?.type !== 'stash') return false;
  stash(message as StashMessage).then(reply, (error: unknown) => reply({ error: String((error as Error)?.message ?? error) }));
  return true;
});
