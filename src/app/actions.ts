import { arrayMove } from '@dnd-kit/sortable';
import {
  INBOX, makeBook, makeLink, normalize, parseText, titleOf, uid,
  type Book, type Library, type Link,
} from '../lib/model';
import { rememberBook, setPrefs } from '../lib/storage';
import { S, type TabInfo } from './store';

export type { TabInfo };

const bookOf = (lib: Library, id: string) => lib.groups.find((g) => g.id === id);
export const sectionName = (lib: Library, id: string) => lib.sections.find((s) => s.id === id)?.name ?? '';

export function currentSection(): string {
  const { view, lib } = S();
  return lib.sections.some((s) => s.id === view) ? view : INBOX;
}

export function findLink(lib: Library, linkId: string) {
  for (const book of lib.groups) {
    const index = book.links.findIndex((l) => l.id === linkId);
    if (index >= 0) return { book, index };
  }
  return null;
}

// ---------- навигация и настройки ----------

export function go(view: string) {
  S().set({ view, query: '' });
  document.getElementById('stacks')?.scrollTo({ top: 0 });
}

export function setDesk(open: boolean) {
  S().set({ deskOpen: open });
  void setPrefs({ deskOpen: open });
}

// Окно «Куда поставить?» для вкладок со стола.
export function placeTabs(tabs: TabInfo[]) {
  if (tabs.length) S().set({ dialog: { kind: 'place', tabs } });
}

// Окно выбора открытых вкладок для конкретной книги.
export function pickTabs(bookId: string) {
  S().set({ dialog: { kind: 'pick-tabs', bookId } });
}

export function reveal(bookId: string) {
  const book = bookOf(S().lib, bookId);
  if (!book) return;
  if (S().lib.sections.find((s) => s.id === book.sectionId)?.collapsed) toggleSection(book.sectionId);
  S().set({ view: 'all', query: '', flash: bookId });
}

export function newBook(sectionId = currentSection()) {
  S().set({ dialog: { kind: 'book', sectionId } });
}

export function toggleTheme() {
  const theme = S().theme === 'dark' ? 'light' : 'dark';
  S().set({ theme });
  void setPrefs({ theme });
}

// Закрепить вкладку самой библиотеки (Chrome держит её слева и не даёт закрыть случайно).
export async function pinLibraryTab() {
  const own = await chrome.tabs.getCurrent();
  if (own?.id) await chrome.tabs.update(own.id, { pinned: true });
  S().set({ ownPinned: true });
  void setPrefs({ pinLibrary: true });
  S().notify('Вкладка «Полок» закреплена');
}

// ---------- ссылки и вкладки ----------

// Совет ИИ «создать шкаф»: новый шкаф с книгой из этих вкладок, одним действием.
export function addTabsToNewShelf(tabs: TabInfo[], shelf: { name: string; icon: string; color: string }) {
  const id = uid();
  const book = makeBook(id, tabs.map((t) => makeLink(t.url, t.title)));
  S().update((lib) => {
    lib.sections.push({ id, name: shelf.name, icon: shelf.icon, color: shelf.color, collapsed: false });
    lib.groups.push(book);
  }, `Шкаф «${shelf.name}» поставлен, вкладки — в новой книге`);
  remember(book.id);
  S().set({ flash: book.id });
}

export function addTabs(tabs: TabInfo[], bookId: string, beforeLinkId?: string, sectionId = currentSection()) {
  const book = bookOf(S().lib, bookId);
  const fresh = tabs.filter((t) => !book?.links.some((l) => l.url === t.url));
  if (!fresh.length) {
    S().notify('Эта вкладка уже есть в книге');
    return;
  }
  const links = fresh.map((t) => makeLink(t.url, t.title));
  const created = book ? null : makeBook(sectionId);
  S().update(
    (lib) => {
      let dest = bookOf(lib, bookId);
      if (!dest && created) {
        dest = created;
        lib.groups.unshift(dest);
        const section = lib.sections.find((s) => s.id === sectionId);
        if (section) section.collapsed = false;
      }
      if (!dest) return;
      const at = beforeLinkId ? dest.links.findIndex((l) => l.id === beforeLinkId) : -1;
      dest.links.splice(at < 0 ? dest.links.length : at, 0, ...links);
      dest.touched = Date.now();
    },
    links.length > 1
      ? `На полку поставлено вкладок: ${links.length}`
      : created ? 'Вкладка стала новой книгой' : 'Вкладка поставлена на полку',
  );
  if (created) S().set({ flash: created.id });
  remember(created?.id ?? bookId);
}

// Недавние книги стоят первыми в окне «Куда поставить?».
function remember(bookId: string) {
  S().set({ recent: [bookId, ...S().recent.filter((id) => id !== bookId)].slice(0, 5) });
  void rememberBook(bookId);
}

export function moveLink(linkId: string, toBookId: string, beforeLinkId?: string) {
  const from = findLink(S().lib, linkId);
  const dest = bookOf(S().lib, toBookId);
  if (!from || !dest) return;
  const cross = from.book.id !== toBookId;
  S().update(
    (lib) => {
      const src = findLink(lib, linkId);
      const to = bookOf(lib, toBookId);
      if (!src || !to) return;
      const over = beforeLinkId ? to.links.findIndex((l) => l.id === beforeLinkId) : -1;
      if (src.book === to) {
        to.links = arrayMove(to.links, src.index, over < 0 ? to.links.length - 1 : over);
        return;
      }
      const [link] = src.book.links.splice(src.index, 1);
      to.links.splice(over < 0 ? to.links.length : over, 0, link);
      to.touched = Date.now();
    },
    cross ? `Ссылка переехала в «${titleOf(dest)}»` : undefined,
  );
}

export function linkToNewBook(linkId: string, sectionId: string) {
  if (!findLink(S().lib, linkId)) return;
  S().update((lib) => {
    const src = findLink(lib, linkId);
    if (!src) return;
    const [link] = src.book.links.splice(src.index, 1);
    lib.groups.unshift(makeBook(sectionId, [link]));
    const section = lib.sections.find((s) => s.id === sectionId);
    if (section) section.collapsed = false;
  }, `Ссылка стала новой книгой в «${sectionName(S().lib, sectionId)}»`);
}

export function openLink(bookId: string, link: Link, background = false) {
  void chrome.tabs.create({ url: link.url, active: !background });
  S().update((lib) => {
    const book = bookOf(lib, bookId);
    const stored = book?.links.find((l) => l.id === link.id);
    if (stored) stored.opened = Date.now();
    if (book) book.touched = Date.now();
  });
}

export function removeLink(bookId: string, linkId: string) {
  const book = bookOf(S().lib, bookId);
  const link = book?.links.find((l) => l.id === linkId);
  if (!book || !link) return;
  S().update((lib) => {
    const stored = bookOf(lib, bookId);
    if (stored) stored.links = stored.links.filter((l) => l.id !== linkId);
    lib.trash.unshift({ id: uid(), deletedAt: Date.now(), link: structuredClone(link), bookId, bookName: titleOf(book) });
  }, 'Ссылка убрана в архив');
}

export function saveLink(bookId: string, linkId: string, patch: { title: string; url: string; note: string }) {
  S().update((lib) => {
    const link = bookOf(lib, bookId)?.links.find((l) => l.id === linkId);
    if (!link) return;
    link.title = patch.title || patch.url || link.url;
    if (patch.url) link.url = patch.url;
    link.note = patch.note;
  });
}

// ---------- книги ----------

export function moveBook(bookId: string, overBookId: string) {
  const lib0 = S().lib;
  const a = bookOf(lib0, bookId);
  const b = bookOf(lib0, overBookId);
  if (!a || !b) return;
  const cross = a.sectionId !== b.sectionId;
  S().update(
    (lib) => {
      const from = lib.groups.findIndex((g) => g.id === bookId);
      const to = lib.groups.findIndex((g) => g.id === overBookId);
      lib.groups[from].sectionId = lib.groups[to].sectionId;
      lib.groups = arrayMove(lib.groups, from, to);
    },
    cross ? `Книга переставлена на полку «${sectionName(lib0, b.sectionId)}»` : undefined,
  );
}

export function bookToSection(bookId: string, sectionId: string) {
  if (!bookOf(S().lib, bookId)) return;
  S().update((lib) => {
    const [book] = lib.groups.splice(lib.groups.findIndex((g) => g.id === bookId), 1);
    book.sectionId = sectionId;
    let last = -1;
    lib.groups.forEach((g, i) => g.sectionId === sectionId && (last = i));
    lib.groups.splice(last + 1, 0, book);
    const section = lib.sections.find((s) => s.id === sectionId);
    if (section) section.collapsed = false;
  }, `Книга переставлена на полку «${sectionName(S().lib, sectionId)}»`);
}

export function pinBook(bookId: string, pinned: boolean) {
  S().update((lib) => {
    const book = bookOf(lib, bookId);
    if (book) book.pinned = pinned;
  }, pinned ? 'Закладка заложена' : 'Закладка убрана');
}

export function renameBook(bookId: string, name: string) {
  S().update((lib) => {
    const book = bookOf(lib, bookId);
    if (book) book.name = name;
  });
}

export function openBook(book: Book) {
  const run = () => {
    for (const link of book.links) void chrome.tabs.create({ url: link.url, active: false });
    S().update((lib) => {
      const stored = bookOf(lib, book.id);
      if (!stored) return;
      stored.touched = Date.now();
      stored.links.forEach((l) => (l.opened = Date.now()));
    });
  };
  if (book.links.length > 15) {
    S().set({
      dialog: { kind: 'confirm', title: 'Открыть все вкладки?', text: `Откроется вкладок: ${book.links.length}.`, confirm: 'Открыть', action: run },
    });
  } else run();
}

export function removeBook(bookId: string) {
  const book = bookOf(S().lib, bookId);
  if (!book) return;
  S().update((lib) => {
    lib.groups = lib.groups.filter((g) => g.id !== bookId);
    lib.trash.unshift({ id: uid(), deletedAt: Date.now(), book: structuredClone(book) });
  }, `Книга «${titleOf(book)}» убрана в архив`);
}

export function saveBook(data: { id?: string; name: string; color: string; sectionId: string; note: string }) {
  if (data.id) {
    S().update((lib) => {
      const book = bookOf(lib, data.id!);
      if (!book) return;
      const moved = book.sectionId !== data.sectionId;
      Object.assign(book, { name: data.name, color: data.color, note: data.note, sectionId: data.sectionId });
      if (moved) {
        // в новом шкафу книга встаёт в конец полки
        lib.groups = [...lib.groups.filter((g) => g !== book), book];
      }
    });
    return;
  }
  const book = makeBook(data.sectionId, [], data.name);
  book.color = data.color;
  book.note = data.note;
  S().update((lib) => {
    lib.groups.unshift(book);
    const section = lib.sections.find((s) => s.id === data.sectionId);
    if (section) section.collapsed = false;
  }, `Книга «${titleOf(book)}» поставлена на полку`);
  const view = S().view;
  if (view !== 'all' && view !== data.sectionId) S().set({ view: data.sectionId });
  S().set({ flash: book.id });
}

// ---------- архив ----------

export function restore(trashId: string) {
  S().update((lib) => {
    const index = lib.trash.findIndex((t) => t.id === trashId);
    if (index < 0) return;
    const [item] = lib.trash.splice(index, 1);
    if (item.book) {
      const book = item.book;
      if (!lib.sections.some((s) => s.id === book.sectionId)) book.sectionId = INBOX;
      if (lib.groups.some((g) => g.id === book.id)) book.id = uid();
      book.touched = Date.now();
      lib.groups.unshift(book);
    } else if (item.link) {
      let book = bookOf(lib, item.bookId ?? '');
      if (!book) {
        book = makeBook(INBOX, [], item.bookName ?? '');
        lib.groups.unshift(book);
      }
      book.links.push(item.link);
    }
  }, 'Возвращено из архива на полку');
}

export function purge(trashId: string) {
  S().update((lib) => {
    lib.trash = lib.trash.filter((t) => t.id !== trashId);
  }, 'Удалено навсегда');
}

export function emptyTrash() {
  const count = S().lib.trash.length;
  S().set({
    dialog: {
      kind: 'confirm',
      title: 'Очистить архив?',
      text: `Удалится навсегда: ${count}. Вернуть их будет нельзя.`,
      confirm: 'Очистить',
      danger: true,
      action: () => S().update((lib) => (lib.trash = []), 'Архив очищен'),
    },
  });
}

// ---------- разделы ----------

export function toggleSection(sectionId: string) {
  S().update((lib) => {
    const section = lib.sections.find((s) => s.id === sectionId);
    if (section) section.collapsed = !section.collapsed;
  });
}

export function moveSection(fromId: string, toId: string) {
  S().update((lib) => {
    const from = lib.sections.findIndex((s) => s.id === fromId);
    const to = lib.sections.findIndex((s) => s.id === toId);
    if (from >= 0 && to >= 0) lib.sections = arrayMove(lib.sections, from, to);
  });
}

export function saveSection(data: { id?: string; name: string; icon: string; color: string }) {
  if (data.id) {
    S().update((lib) => {
      const section = lib.sections.find((s) => s.id === data.id);
      if (section) Object.assign(section, { name: data.name, icon: data.icon, color: data.color });
    });
    return;
  }
  const id = uid();
  S().update((lib) => {
    lib.sections.push({ id, name: data.name, icon: data.icon, color: data.color, collapsed: false });
  }, `Шкаф «${data.name}» поставлен`);
  go(id);
}

// Сначала спрашиваем, что делать с книгами шкафа.
export function askDeleteSection(sectionId: string) {
  if (sectionId !== INBOX) S().set({ dialog: { kind: 'delete-section', sectionId } });
}

// mode: 'inbox' — книги переезжают в «Неразобранное»; 'archive' — уходят в архив вместе со шкафом.
export function deleteSection(sectionId: string, mode: 'inbox' | 'archive' = 'inbox') {
  if (sectionId === INBOX) return;
  const lib0 = S().lib;
  const name = sectionName(lib0, sectionId);
  const books = lib0.groups.filter((g) => g.sectionId === sectionId);
  S().update(
    (lib) => {
      lib.sections = lib.sections.filter((s) => s.id !== sectionId);
      if (mode === 'archive') {
        const now = Date.now();
        lib.groups = lib.groups.filter((g) => g.sectionId !== sectionId);
        for (const book of books) lib.trash.unshift({ id: uid(), deletedAt: now, book: structuredClone(book) });
      } else {
        lib.groups.forEach((g) => g.sectionId === sectionId && (g.sectionId = INBOX));
      }
    },
    mode === 'archive' && books.length
      ? `Шкаф «${name}» убран, книги (${books.length}) — в архиве`
      : books.length
        ? `Шкаф «${name}» убран, книги переехали в «Неразобранное»`
        : `Шкаф «${name}» убран`,
  );
  if (S().view === sectionId) S().set({ view: 'all' });
}

// ---------- импорт и копия ----------

export function importText(text: string) {
  const books = parseText(text, currentSection());
  if (!books.length) {
    S().notify('Ссылок в тексте не нашлось');
    return;
  }
  if (S().view === 'settings' || S().view === 'trash') S().set({ view: 'all' });
  S().update((lib) => lib.groups.unshift(...books), `Добавлено книг: ${books.length}`);
}

export async function restoreFile(file: File) {
  try {
    const text = await file.text();
    if (file.name.endsWith('.txt')) return importText(text);
    const restored = normalize(JSON.parse(text));
    S().set({ view: 'all' });
    S().update((lib) => Object.assign(lib, restored), 'Копия восстановлена');
  } catch (error) {
    S().notify(`Не удалось прочитать файл: ${(error as Error).message}`);
  }
}

export function exportLibrary() {
  const blob = new Blob([JSON.stringify(S().lib, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `polki-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
