// Раскладка вкладок по полкам по смыслу. Чистые функции: на входе векторы заголовков,
// на выходе план — какие шкафы и книги создать и что куда положить. Сама модель живёт в engine.ts.
import { host } from '../model';
import { CATEGORIES, hostMatches } from './categories';

export type Vec = Float32Array | number[];

export interface PlanItem {
  id: string; // id ссылки или вкладки
  title: string;
  url: string;
  vec: Vec;
}

// Куда можно положить: существующий шкаф (с его книгами) или новая тема.
export interface PlanTarget {
  key: string;
  sectionId?: string;
  name: string;
  icon: string;
  color: string;
  vec: Vec;
  hosts: string[];
  books: { id: string; vec: Vec }[];
}

export interface PlanBook {
  key: string;
  bookId?: string; // если ссылки дописываются в существующую книгу
  name: string;
  items: string[];
}

export interface PlanShelf {
  key: string;
  sectionId?: string; // существующий шкаф
  name: string;
  icon: string;
  color: string;
  books: PlanBook[];
}

export interface Plan {
  shelves: PlanShelf[];
  rest: string[]; // не нашлось уверенного места — останется в «Неразобранном»
}

// Пороги подобраны на multilingual-e5: у неё сходство несвязанных текстов около 0,75–0,8.
export const TUNING = {
  minShelf: 0.8, // ниже — не уверены, оставляем в «Неразобранном»
  hostBonus: 0.05, // сайт точно про эту тему
  joinBook: 0.88, // похоже на существующую книгу — дописываем в неё
  mergeBooks: 0.9, // когда книг уже достаточно, склеиваем только почти одинаковые группы
  attachSingle: 0.82, // одиночку прицепляем к ближайшей книге
};

export const dot = (a: Vec, b: Vec) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

export function mean(rows: Vec[]): number[] {
  const out = new Array<number>(rows[0].length).fill(0);
  for (const r of rows) for (let i = 0; i < out.length; i++) out[i] += r[i];
  const n = Math.hypot(...out) || 1;
  return out.map((x) => x / n);
}

// Текст, по которому модель понимает вкладку: заголовок и сайт.
export const itemText = (title: string, url: string) => {
  const site = host(url);
  // Локальные адреса (127.0.0.1, localhost) ничего не говорят о смысле — не путаем ими модель.
  return /^(localhost|[\d.]+|\[[\da-f:]+\])(:\d+)?$/i.test(site) ? title || url : `${title || url} (${site})`;
};

// Тексты для векторов новых тем: название для модели (не зависит от языка интерфейса) и примеры.
export const categoryTexts = () => CATEGORIES.map((c) => [c.label, ...c.examples]);

const STOP = new Set(
  'это как что для или при без над под про его она они так уже все всё еще ещё есть the and for with from your how what when why you are this that new online смотреть купить рецепт google'.split(' '),
);

// Имя книги: общее слово из заголовков, если оно есть больше чем у половины ссылок.
export function bookName(titles: string[]) {
  if (titles.length < 2) return '';
  const count = new Map<string, { n: number; word: string }>();
  for (const title of titles) {
    const seen = new Set<string>();
    for (const raw of title.split(/[^\p{L}\p{N}]+/u)) {
      const key = raw.toLowerCase();
      if (key.length < 4 || STOP.has(key) || /^\d+$/.test(key) || seen.has(key)) continue;
      seen.add(key);
      const entry = count.get(key) ?? { n: 0, word: raw };
      entry.n++;
      count.set(key, entry);
    }
  }
  const best = [...count.values()].filter((e) => e.n >= 2 && e.n / titles.length >= 0.5).sort((a, b) => b.n - a.n)[0];
  if (!best) return '';
  return best.word.charAt(0).toUpperCase() + best.word.slice(1);
}

function clusters(items: PlanItem[]): PlanItem[][] {
  let groups = items.map((item) => [item]);
  const sim = (a: PlanItem[], b: PlanItem[]) => {
    let s = 0;
    for (const x of a) for (const y of b) s += dot(x.vec, y.vec) + (host(x.url) === host(y.url) ? 0.04 : 0);
    return s / (a.length * b.length);
  };
  // Сколько книг на полке нормально: примерно по 5 ссылок, не больше 8 книг.
  const want = Math.min(8, Math.max(1, Math.ceil(items.length / 5)));
  // Одна книга не забирает всю полку: не больше половины ссылок (но до 6 — можно).
  const cap = Math.max(6, Math.ceil(items.length / 2));
  for (;;) {
    let best = -1;
    let bi = 0;
    let bj = 0;
    for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        if (groups[i].length + groups[j].length > cap) continue;
        const s = sim(groups[i], groups[j]);
        if (s > best) [best, bi, bj] = [s, i, j];
      }
    if (best < 0) break;
    if (best < TUNING.mergeBooks && groups.length <= want) break;
    if (best < TUNING.minShelf) break;
    groups[bi] = groups[bi].concat(groups[bj]);
    groups.splice(bj, 1);
  }
  // Одиночки: к ближайшей книге, если похожи, иначе вместе в «Разное».
  const singles = groups.filter((g) => g.length === 1).map((g) => g[0]);
  groups = groups.filter((g) => g.length > 1);
  const odd: PlanItem[] = [];
  for (const item of singles) {
    let best = -1;
    let at = -1;
    groups.forEach((g, i) => {
      const s = sim([item], g);
      if (s > best) [best, at] = [s, i];
    });
    if (at >= 0 && best >= TUNING.attachSingle) groups[at].push(item);
    else odd.push(item);
  }
  if (odd.length) groups.push(odd);
  return groups.sort((a, b) => b.length - a.length);
}

export function makePlan(items: PlanItem[], targets: PlanTarget[]): Plan {
  const byTarget = new Map<string, PlanItem[]>();
  const rest: string[] = [];
  for (const item of items) {
    let best = -Infinity;
    let pick: PlanTarget | undefined;
    for (const t of targets) {
      const s = dot(item.vec, t.vec) + (hostMatches(item.url, t.hosts) ? TUNING.hostBonus : 0);
      if (s > best) [best, pick] = [s, t];
    }
    if (!pick || best < TUNING.minShelf) rest.push(item.id);
    else byTarget.set(pick.key, [...(byTarget.get(pick.key) ?? []), item]);
  }

  const shelves: PlanShelf[] = [];
  for (const t of targets) {
    const mine = byTarget.get(t.key);
    if (!mine?.length) continue;
    const books: PlanBook[] = [];
    // Сначала дописываем в похожие существующие книги шкафа.
    const fresh: PlanItem[] = [];
    for (const item of mine) {
      let best = -1;
      let bookId = '';
      for (const b of t.books) {
        const s = dot(item.vec, b.vec);
        if (s > best) [best, bookId] = [s, b.id];
      }
      if (bookId && best >= TUNING.joinBook) {
        const book = books.find((b) => b.bookId === bookId);
        if (book) book.items.push(item.id);
        else books.push({ key: 'b:' + bookId, bookId, name: '', items: [item.id] });
      } else fresh.push(item);
    }
    clusters(fresh).forEach((group, i) => {
      books.push({ key: `${t.key}:${i}`, name: bookName(group.map((g) => g.title)), items: group.map((g) => g.id) });
    });
    shelves.push({ key: t.key, sectionId: t.sectionId, name: t.name, icon: t.icon, color: t.color, books });
  }
  // Существующие шкафы первыми, новые — по числу ссылок.
  const size = (s: PlanShelf) => s.books.reduce((n, b) => n + b.items.length, 0);
  shelves.sort((a, b) => Number(Boolean(b.sectionId)) - Number(Boolean(a.sectionId)) || size(b) - size(a));
  return { shelves, rest };
}
