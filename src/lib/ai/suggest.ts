// Подсказка «куда положить»: у каждой книги, шкафа и темы хранится вектор смысла (aiIndex в хранилище),
// поэтому и библиотека, и окно на панели Chrome считают только вектор новой вкладки.
// Подсказка бывает трёх видов: существующая книга, новая книга в подходящем шкафу или новый шкаф по теме.
import { INBOX, type Book, type Library } from '../model';
import { CATEGORIES } from './categories';
import { embed, isDownloaded, type ModelKey } from './engine';
import { categoryTexts, dot, itemText, mean, type Vec } from './plan';

export const INDEX_KEY = 'aiIndex';
const SAMPLE = 6; // сколько ссылок книги описывают её смысл

// Насколько лучший шкаф должен выделяться: над средним по всем и над вторым местом.
// Книга внутри выбранного шкафа советуется, если похожа на вкладку не меньше чем на book.
export const SUGGEST = { overAverage: 0.025, overSecond: 0.006, book: 0.86 };

interface IndexEntry {
  sig: string;
  vec: number[];
}
export interface AiIndex {
  model: ModelKey;
  books: Record<string, IndexEntry>;
  names: Record<string, number[]>; // названия шкафов
  themes: Record<string, number[]>; // темы для новых шкафов
}

export type Suggestion =
  | { kind: 'book'; bookId: string; sectionId: string; score: number }
  | { kind: 'shelf'; sectionId: string; score: number }
  | { kind: 'new'; name: string; icon: string; color: string; score: number };

const sample = (book: Book) => book.links.slice(0, SAMPLE);
const sigOf = (book: Book) => sample(book).map((l) => l.id).join(',') + '|' + book.name;
const round = (v: Vec) => Array.from(v, (x) => Math.round(x * 1e4) / 1e4);

export async function readIndex(model: ModelKey): Promise<AiIndex> {
  const stored = (await chrome.storage.local.get(INDEX_KEY))[INDEX_KEY] as Partial<AiIndex> | undefined;
  const fresh = stored?.model === model;
  return { model, books: (fresh && stored.books) || {}, names: (fresh && stored.names) || {}, themes: (fresh && stored.themes) || {} };
}

// Досчитывает векторы новых и изменившихся книг, названий шкафов и тем; убирает удалённое.
// Пересчёт идёт по одному: второй запрос ждёт первый, а потом досчитывает только то, что изменилось.
let queue: Promise<unknown> = Promise.resolve();
export function updateIndex(lib: Library, model: ModelKey): Promise<AiIndex> {
  const run = queue.then(() => refresh(lib, model));
  queue = run.catch(() => undefined);
  return run;
}

async function refresh(lib: Library, model: ModelKey) {
  const index = await readIndex(model);
  let changed = false;
  const books = lib.groups.filter((g) => g.links.length);
  const alive = new Set(books.map((b) => b.id));
  for (const id of Object.keys(index.books))
    if (!alive.has(id)) {
      delete index.books[id];
      changed = true;
    }
  const stale = books.filter((b) => index.books[b.id]?.sig !== sigOf(b));
  for (let i = 0; i < stale.length; i += 40) {
    const part = stale.slice(i, i + 40);
    const texts = part.flatMap((b) => [...(b.name ? [b.name] : []), ...sample(b).map((l) => itemText(l.title, l.url))]);
    const vecs = await embed(model, texts);
    let k = 0;
    for (const b of part) {
      const n = (b.name ? 1 : 0) + sample(b).length;
      index.books[b.id] = { sig: sigOf(b), vec: round(mean(vecs.slice(k, k + n))) };
      k += n;
    }
    changed = true;
  }
  const names = lib.sections.map((s) => s.name).filter((n) => !index.names[n]);
  if (names.length) {
    (await embed(model, names)).forEach((v, i) => (index.names[names[i]] = round(v)));
    changed = true;
  }
  if (!Object.keys(index.themes).length) {
    const texts = categoryTexts();
    const vecs = await embed(model, texts.flat());
    let k = 0;
    CATEGORIES.forEach((c, i) => {
      index.themes[c.key] = round(mean(vecs.slice(k, k + texts[i].length)));
      k += texts[i].length;
    });
    changed = true;
  }
  if (changed) await chrome.storage.local.set({ [INDEX_KEY]: index });
  return index;
}

// До двух подсказок разного вида, самая уверенная первой. Пусто — если уверенности нет.
export async function suggestPlaces(lib: Library, model: ModelKey, title: string, url: string, index?: AiIndex): Promise<Suggestion[]> {
  if (!(await isDownloaded(model))) return [];
  const idx = index ?? (await readIndex(model));
  if (!Object.keys(idx.themes).length) return [];
  const [q] = await embed(model, [itemText(title, url)]);

  // Кандидаты-шкафы: существующие (название + книги) и темы, которых ещё нет.
  const bookVecs = new Map<string, number[][]>();
  for (const b of lib.groups) {
    const entry = idx.books[b.id];
    if (entry && b.sectionId !== INBOX) bookVecs.set(b.sectionId, [...(bookVecs.get(b.sectionId) ?? []), entry.vec]);
  }
  type Place = { score: number; sectionId?: string; theme?: (typeof CATEGORIES)[number] };
  const pool: Place[] = [];
  for (const section of lib.sections) {
    if (section.id === INBOX) continue;
    const name = idx.names[section.name];
    const rows = bookVecs.get(section.id) ?? [];
    if (name || rows.length) pool.push({ sectionId: section.id, score: dot(q, mean([...(name ? [name, name] : []), ...rows])) });
  }
  const taken = lib.sections.map((s) => idx.names[s.name]).filter(Boolean);
  for (const c of CATEGORIES) {
    const vec = idx.themes[c.key];
    if (vec && !taken.some((n) => dot(n, vec) >= 0.9)) pool.push({ theme: c, score: dot(q, vec) });
  }
  if (pool.length < 2) return [];
  pool.sort((a, b) => b.score - a.score);
  const avg = pool.reduce((n, p) => n + p.score, 0) / pool.length;
  const [top, second] = pool;
  // Для отладки: что и с каким сходством сравнивали в последний раз (смотреть в консоли страницы).
  (globalThis as Record<string, unknown>).polkiLastAdvice = {
    avg,
    pool: pool.map((p) => [p.theme ? 'тема ' + p.theme.name : lib.sections.find((s) => s.id === p.sectionId)?.name, Math.round(p.score * 1000) / 1000]),
  };
  // У этой модели всё похоже на всё (0,85–0,9), поэтому верим только явному отрыву лучшего варианта.
  if (top.score - avg < SUGGEST.overAverage || top.score - second.score < SUGGEST.overSecond) return [];

  if (top.theme) return [{ kind: 'new', name: top.theme.name, icon: top.theme.icon, color: top.theme.color, score: top.score }];
  const out: Suggestion[] = [];
  let best: Extract<Suggestion, { kind: 'book' }> | null = null;
  for (const b of lib.groups) {
    const entry = idx.books[b.id];
    if (b.sectionId !== top.sectionId || !entry || b.links.some((l) => l.url === url)) continue;
    const s = dot(q, entry.vec);
    if (s >= SUGGEST.book && (!best || s > best.score)) best = { kind: 'book', bookId: b.id, sectionId: b.sectionId, score: s };
  }
  if (best) out.push(best);
  out.push({ kind: 'shelf', sectionId: top.sectionId!, score: top.score });
  return out;
}
