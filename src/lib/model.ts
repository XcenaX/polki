// Модель библиотеки: разделы (шкафы), книги (группы вкладок) и ссылки (оглавление).
// Структура совместима с первой версией: тот же ключ хранилища и поля sections / groups.

export interface Link {
  id: string;
  url: string;
  title: string;
  note: string;
  added?: number;
  opened?: number;
}

export interface Book {
  id: string;
  sectionId: string;
  name: string;
  note: string;
  pinned: boolean;
  color: string;
  created: number;
  touched?: number;
  links: Link[];
}

export interface Section {
  id: string;
  name: string;
  icon: string;
  color: string;
  collapsed: boolean;
}

export interface TrashItem {
  id: string;
  deletedAt: number;
  book?: Book;
  link?: Link;
  bookId?: string;
  bookName?: string;
}

export interface Library {
  version: 2;
  rev: string;
  sections: Section[];
  groups: Book[];
  trash: TrashItem[];
}

export const INBOX = 'inbox';
export const DAY = 86_400_000;
export const DUST_AFTER = 30 * DAY;
export const TRASH_KEEP = 30 * DAY;

export interface Swatch { name: string; value: string }

// Цвета ярлыков разделов: яркие, чтобы различать ящики каталога.
export const SECTION_COLORS: Swatch[] = [
  { name: 'Лазурь', value: '#5b8def' },
  { name: 'Малахит', value: '#3fae7a' },
  { name: 'Янтарь', value: '#e0a030' },
  { name: 'Аметист', value: '#9b72e8' },
  { name: 'Коралл', value: '#e8706a' },
  { name: 'Бирюза', value: '#2fb0bd' },
  { name: 'Роза', value: '#e0659c' },
  { name: 'Олива', value: '#97a43a' },
  { name: 'Пепел', value: '#8f96a3' },
];

// Цвета переплётов: глубокие, «кожаные».
export const COVERS: Swatch[] = [
  { name: 'Бордо', value: '#7b2732' },
  { name: 'Сапфир', value: '#1f4275' },
  { name: 'Изумруд', value: '#1f5c46' },
  { name: 'Охра', value: '#946316' },
  { name: 'Слива', value: '#5c2b60' },
  { name: 'Морская волна', value: '#1c5f66' },
  { name: 'Графит', value: '#3b4049' },
  { name: 'Терракота', value: '#97432a' },
  { name: 'Оливка', value: '#565f2a' },
  { name: 'Индиго', value: '#33306e' },
];

export const EMOJIS = [
  '📥', '📁', '🏢', '💼', '📊', '💰', '🛠️', '💬',
  '⚽', '✈️', '🏠', '🛒', '🎮', '🎬', '📚', '🎓',
  '🎵', '💡', '🧪', '📰', '🌐', '❤️', '🔒', '⭐',
];

const GUESS: [RegExp, string, string][] = [
  [/неразобран|входящ/i, '📥', '#8f96a3'],
  [/работ|офис|work/i, '🏢', '#5b8def'],
  [/спорт/i, '⚽', '#3fae7a'],
  [/трев|travel|путеш|поезд/i, '✈️', '#2fb0bd'],
  [/досуг|аниме|манг|кино|игр|фильм/i, '🎮', '#9b72e8'],
];

export const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 12);

function hash(text: string) {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

export const coverFor = (id: string) => COVERS[hash(id) % COVERS.length].value;
export const isHex = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function emptyLibrary(): Library {
  return {
    version: 2,
    rev: uid(),
    sections: [{ id: INBOX, name: 'Неразобранное', icon: '📥', color: '#8f96a3', collapsed: false }],
    groups: [],
    trash: [],
  };
}

// Схемы, которые нельзя ни сохранять, ни открывать (могли бы прийти из чужого файла).
export const isSafeUrl = (url: unknown): url is string =>
  typeof url === 'string' && /^[a-z][a-z0-9+.-]*:/i.test(url) && !/^(javascript|data|vbscript):/i.test(url);

// Что имеет смысл сохранять из открытых вкладок: не пустые и не служебные страницы.
export const isSavable = (url?: string) => /^(https?|file|ftp):/i.test(url || '');

export function makeLink(url: string, title?: string, note = ''): Link {
  return { id: uid(), url, title: title || url, note, added: Date.now() };
}

export function makeBook(sectionId: string, links: Link[] = [], name = ''): Book {
  const id = uid();
  const now = Date.now();
  return { id, sectionId, name, note: '', pinned: false, color: coverFor(id), created: now, touched: now, links };
}

export function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '') || 'файл';
  } catch {
    return '';
  }
}

export function siteName(url: string) {
  const name = host(url);
  if (!name || name === 'файл') return name ? 'Файлы' : '';
  if (/^[\d.]+$/.test(name) || !name.includes('.')) return name;
  const main = name.split('.').at(-2) ?? name;
  return main[0].toUpperCase() + main.slice(1);
}

// Название для книги без имени: самые частые сайты внутри.
export function autoName(book: Book) {
  const count = new Map<string, number>();
  for (const link of book.links) {
    const site = siteName(link.url);
    if (site) count.set(site, (count.get(site) || 0) + 1);
  }
  const sites = [...count].sort((a, b) => b[1] - a[1]).map(([site]) => site);
  if (!sites.length) return 'Пустая книга';
  return sites.slice(0, 3).join(', ') + (sites.length > 3 ? ` и ещё ${sites.length - 3}` : '');
}

export const titleOf = (book: Book) => book.name || autoName(book);
export const linkCount = (books: Book[]) => books.reduce((n, b) => n + b.links.length, 0);

export const lastActivity = (book: Book) =>
  Math.max(book.created || 0, book.touched || 0, ...book.links.map((l) => l.opened || 0));
export const isDusty = (book: Book, now = Date.now()) => now - lastActivity(book) > DUST_AFTER;

const str = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

// Дописывает поля новых версий и чинит негодные значения. Мутирует и возвращает тот же объект.
export function upgrade(lib: Library, now = Date.now()): Library {
  const fresh = (lib as { version: number }).version !== 2;
  lib.version = 2;
  lib.trash = Array.isArray(lib.trash) ? lib.trash.filter((t) => now - t.deletedAt < TRASH_KEEP) : [];
  lib.sections.forEach((section, index) => {
    const guess = GUESS.find(([pattern]) => pattern.test(section.name));
    if (typeof section.icon !== 'string' || !section.icon || section.icon.length > 8) section.icon = guess?.[1] ?? '📁';
    if (!isHex(section.color)) section.color = guess?.[2] ?? SECTION_COLORS[index % SECTION_COLORS.length].value;
    section.collapsed = Boolean(section.collapsed);
  });
  lib.groups.forEach((book) => {
    book.pinned = Boolean(book.pinned);
    book.name = str(book.name);
    book.note = str(book.note);
    if (!isHex(book.color)) book.color = coverFor(book.id);
    // История открытий из первой версии неизвестна: начинаем без пыли.
    if (fresh) book.touched = now;
    book.links.forEach((link) => (link.note = str(link.note)));
  });
  return lib;
}

// Приводит данные из файла к корректной библиотеке или бросает ошибку.
export function normalize(data: unknown): Library {
  const raw = data as { version?: number; sections?: unknown; groups?: unknown };
  if (!raw || !Array.isArray(raw.groups) || !Array.isArray(raw.sections)) {
    throw new Error('Это не копия «Полок»');
  }
  const lib = emptyLibrary();
  (lib as { version: number }).version = raw.version === 2 ? 2 : 1;
  for (const s of raw.sections as Record<string, unknown>[]) {
    if (!s?.id) continue;
    const fields = { name: str(s.name, 'Без названия'), icon: str(s.icon), color: str(s.color), collapsed: Boolean(s.collapsed) };
    if (s.id === INBOX) Object.assign(lib.sections[0], fields, { name: str(s.name, 'Неразобранное') });
    else lib.sections.push({ id: String(s.id), ...fields });
  }
  const known = new Set(lib.sections.map((s) => s.id));
  for (const g of raw.groups as Record<string, unknown>[]) {
    const links = ((g?.links as Record<string, unknown>[]) || [])
      .filter((l) => isSafeUrl(l?.url))
      .map((l) => ({
        id: str(l.id) || uid(),
        url: l.url as string,
        title: str(l.title) || (l.url as string),
        note: str(l.note),
        added: num(l.added),
        opened: num(l.opened),
      }));
    lib.groups.push({
      id: str(g.id) || uid(),
      sectionId: known.has(g.sectionId as string) ? (g.sectionId as string) : INBOX,
      name: str(g.name),
      note: str(g.note),
      pinned: Boolean(g.pinned),
      color: str(g.color),
      created: num(g.created) ?? Date.now(),
      touched: num(g.touched),
      links,
    });
  }
  return upgrade(lib);
}

// Формат OneTab: «адрес | название», группы разделены пустой строкой.
export function parseText(text: string, sectionId = INBOX) {
  const books: Book[] = [];
  for (const block of text.replace(/\r/g, '').split(/\n\s*\n/)) {
    const links: Link[] = [];
    for (const line of block.split('\n')) {
      const [url, ...rest] = line.split(' | ');
      if (isSafeUrl(url.trim())) links.push(makeLink(url.trim(), rest.join(' | ').trim()));
    }
    if (links.length) books.push(makeBook(sectionId, links));
  }
  return books;
}
