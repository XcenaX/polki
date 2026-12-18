// ИИ-раскладка в приложении: загрузка модели по кнопке, план раскладки и его применение,
// подсказка книги для вкладки. Всё считается локально.
import { CATEGORIES } from '../lib/ai/categories';
import { embed, isDownloaded, loadModel, MODELS, removeModel, type ModelKey } from '../lib/ai/engine';
import { categoryTexts, dot, itemText, makePlan, mean, type Plan, type PlanItem, type PlanTarget, type Vec } from '../lib/ai/plan';
import { t } from '../lib/i18n';
import { INBOX, isSavable, makeBook, makeLink, uid, type Library } from '../lib/model';
import { setPrefs } from '../lib/storage';
import { INDEX_KEY, suggestPlaces, updateIndex, type Suggestion } from '../lib/ai/suggest';
import { S, type AiPlanSource, type TabInfo } from './store';

const patch = (p: Partial<ReturnType<typeof S>['ai']>) => S().set({ ai: { ...S().ai, ...p } });

export async function refreshAi() {
  patch({ ready: await isDownloaded(S().ai.model) });
  scheduleIndex();
}

// Скачать (или поднять из кэша) модель с полосой прогресса.
export async function downloadModel(key: ModelKey = S().ai.model): Promise<boolean> {
  patch({ progress: 0, error: null, model: key });
  void setPrefs({ aiModel: key });
  try {
    await loadModel(key, (p) => patch({ progress: p.total ? Math.min(0.99, p.loaded / p.total) : 0 }));
    patch({ progress: null, ready: true });
    scheduleIndex();
    return true;
  } catch (error) {
    patch({ progress: null, error: (error as Error)?.message ?? String(error) });
    S().notify(t('ai.downloadFailed'));
    return false;
  }
}

export async function deleteModel(key: ModelKey = S().ai.model) {
  await removeModel(key);
  // Векторы книг без модели не нужны: освобождаем и это место.
  await chrome.storage.local.remove(INDEX_KEY);
  vectors.clear();
  patch({ ready: false });
  S().notify(t('ai.deleted', { size: MODELS[key].size }));
}

export function setAiSuggest(on: boolean) {
  void setPrefs({ aiSuggest: on });
  patch({ suggest: on });
}

// Векторы ссылок библиотеки кэшируем: заголовки почти не меняются.
const vectors = new Map<string, Vec>();
async function vecs(texts: { key: string; text: string }[], onStep?: (done: number) => void) {
  const missing = texts.filter((t) => !vectors.has(t.key));
  if (missing.length) {
    const out = await embed(S().ai.model, missing.map((m) => m.text), onStep);
    missing.forEach((m, i) => vectors.set(m.key, out[i]));
  }
  return texts.map((t) => vectors.get(t.key)!);
}

// Куда можно класть: существующие шкафы (по их книгам) и новые темы, которых ещё нет.
async function targetsFor(lib: Library): Promise<PlanTarget[]> {
  const sections = lib.sections.filter((s) => s.id !== INBOX);
  const sample = (id: string) => lib.groups.filter((g) => g.sectionId === id).flatMap((g) => g.links.slice(0, 6).map((l) => ({ g, l }))).slice(0, 60);
  const targets: PlanTarget[] = [];
  const names = await vecs(sections.map((s) => ({ key: 'section:' + s.name, text: s.name })));
  for (const [i, s] of sections.entries()) {
    const links = sample(s.id);
    const lv = await vecs(links.map(({ l }) => ({ key: 'link:' + l.id, text: itemText(l.title, l.url) })));
    const books = lib.groups
      .filter((g) => g.sectionId === s.id)
      .map((g) => ({ id: g.id, rows: links.map((x, j) => (x.g.id === g.id ? lv[j] : null)).filter(Boolean) as Vec[] }))
      .filter((b) => b.rows.length)
      .map((b) => ({ id: b.id, vec: mean(b.rows) }));
    // Название шкафа весит как треть его содержимого: пустой шкаф всё равно находится по имени.
    const vec = lv.length ? mean([names[i], names[i], ...lv.slice(0, 4), mean(lv)]) : mean([names[i]]);
    targets.push({ key: s.id, sectionId: s.id, name: s.name, icon: s.icon, color: s.color, vec, hosts: [], books });
  }
  const cats = categoryTexts();
  const flat = cats.flatMap((texts, ci) => texts.map((text, ti) => ({ key: `cat:${ci}:${ti}`, text })));
  const cv = await vecs(flat);
  // Название темы на языке интерфейса: английский шкаф «Work» тоже узнаётся как тема «Работа».
  const nv = await vecs(CATEGORIES.map((c, ci) => ({ key: `catname:${ci}`, text: c.name })));
  let k = 0;
  CATEGORIES.forEach((c, ci) => {
    const rows = cats[ci].map(() => cv[k++]);
    const vec = mean(rows);
    // Тема уже есть шкафом (похоже по названию) — новую не заводим, шкаф получает её сайты.
    const same = targets.find((t) => {
      if (!t.sectionId) return false;
      const own = names[sections.findIndex((s) => s.id === t.sectionId)];
      return Math.max(dot(own, rows[0]), dot(own, nv[ci])) >= 0.92;
    });
    if (same) {
      // Шкаф и есть эта тема: добавляем ему её примеры и сайты (пустой шкаф иначе узнаётся только по названию).
      same.hosts.push(...c.hosts);
      same.vec = same.books.length ? mean([same.vec, same.vec, vec]) : vec;
    }
    else targets.push({ key: 'cat:' + c.key, name: c.name, icon: c.icon, color: c.color, vec, hosts: c.hosts, books: [] });
  });
  return targets;
}

export interface PlanInput {
  id: string;
  title: string;
  url: string;
}

async function buildPlan(items: PlanInput[], source: AiPlanSource) {
  const ready = await downloadModel();
  if (!ready) return;
  patch({ busy: t('ai.sorting') });
  try {
    const lib = S().lib;
    const targets = await targetsFor(lib);
    const iv = await vecs(items.map((i) => ({ key: 'item:' + i.url + '|' + i.title, text: itemText(i.title, i.url) })), (done) =>
      patch({ busy: t('ai.reading', { done, total: items.length }) }),
    );
    const planItems: PlanItem[] = items.map((it, i) => ({ ...it, vec: iv[i] }));
    const plan = makePlan(planItems, targets);
    S().set({ dialog: { kind: 'ai-plan', plan, source, items: Object.fromEntries(items.map((i) => [i.id, { title: i.title, url: i.url }])) } });
  } finally {
    patch({ busy: null });
  }
}

// Разложить всё из «Неразобранного».
export function sortInbox() {
  const links = S().lib.groups.filter((g) => g.sectionId === INBOX).flatMap((g) => g.links);
  if (!links.length) {
    S().notify(t('ai.inboxEmpty'));
    return;
  }
  void buildPlan(links.map((l) => ({ id: l.id, title: l.title, url: l.url })), 'inbox');
}

const openSavable = (tabs: TabInfo[]) => {
  const own = chrome.runtime.getURL('');
  const seen = new Set<string>();
  return tabs.filter((t) => isSavable(t.url) && !t.url.startsWith(own) && !seen.has(t.url) && seen.add(t.url));
};

// Разложить все открытые вкладки (первый запуск).
export function sortOpenTabs() {
  const tabs = openSavable(S().openTabs);
  if (!tabs.length) {
    S().notify(t('ai.noTabs'));
    return;
  }
  void buildPlan(tabs.map((t) => ({ id: 't' + t.tabId, title: t.title, url: t.url })), 'tabs');
}

// Без ИИ: все открытые вкладки — в «Неразобранное», по книге на окно.
export function importOpenTabs() {
  const tabs = openSavable(S().openTabs);
  if (!tabs.length) {
    S().notify(t('ai.noTabs'));
    return;
  }
  const windows = [...new Set(tabs.map((t) => t.window))];
  const books = windows.map((w) => makeBook(INBOX, tabs.filter((t) => t.window === w).map((t) => makeLink(t.url, t.title))));
  S().update((lib) => {
    lib.groups.unshift(...books);
  }, t('ai.imported', { n: tabs.length }));
  S().set({ view: 'all' });
}

export interface EditedPlan {
  plan: Plan;
  names: Record<string, string>; // key шкафа или книги → новое имя
  skip: Set<string>; // key выключенных шкафов и книг
}

// Применить план: создать шкафы и книги, перенести ссылки. Одним действием, которое можно отменить.
export function applyPlan(edited: EditedPlan, source: AiPlanSource, items: Record<string, { title: string; url: string }>) {
  const { plan, names, skip } = edited;
  const used = plan.shelves.filter((s) => !skip.has(s.key)).map((s) => s.books.filter((b) => !skip.has(b.key)));
  const moved = used.flat().reduce((n, b) => n + b.items.length, 0);
  const count = used.filter((books) => books.length).length;
  S().update((lib) => {
    const inboxLinks = new Map(lib.groups.filter((g) => g.sectionId === INBOX).flatMap((g) => g.links.map((l) => [l.id, { g, l }] as const)));
    const take = (id: string) => {
      if (source === 'tabs') return makeLink(items[id].url, items[id].title);
      const hit = inboxLinks.get(id);
      if (!hit) return null;
      hit.g.links = hit.g.links.filter((l) => l.id !== id);
      return hit.l;
    };
    const left: string[] = [...plan.rest];
    for (const shelf of plan.shelves) {
      const offShelf = skip.has(shelf.key);
      const books = shelf.books.filter((b) => {
        if (offShelf || skip.has(b.key)) {
          left.push(...b.items);
          return false;
        }
        return true;
      });
      if (!books.length) continue;
      let sectionId = shelf.sectionId;
      if (!sectionId) {
        sectionId = uid();
        lib.sections.push({ id: sectionId, name: names[shelf.key]?.trim() || shelf.name, icon: shelf.icon, color: shelf.color, collapsed: false });
      }
      for (const b of books) {
        const links = b.items.map(take).filter(Boolean) as ReturnType<typeof makeLink>[];
        if (!links.length) continue;
        const existing = b.bookId ? lib.groups.find((g) => g.id === b.bookId) : undefined;
        if (existing) {
          existing.links.push(...links);
          existing.touched = Date.now();
        } else lib.groups.push(makeBook(sectionId, links, names[b.key]?.trim() ?? b.name));
      }
    }
    if (source === 'tabs' && left.length) lib.groups.unshift(makeBook(INBOX, left.map(take).filter(Boolean) as ReturnType<typeof makeLink>[]));
    lib.groups = lib.groups.filter((g) => g.sectionId !== INBOX || g.links.length || g.name);
  }, t('ai.applied', { moved, count }));
  S().set({ view: 'all', dialog: null });
}

// Подсказки для «Куда поставить?»: книга, новая книга в шкафу или новый шкаф — если уверены.
export async function suggestFor(title: string, url: string): Promise<Suggestion[]> {
  const ai = S().ai;
  if (!ai.ready || !ai.suggest) return [];
  const index = await updateIndex(S().lib, ai.model);
  return suggestPlaces(S().lib, ai.model, title, url, index);
}

// Векторы книг держим свежими, чтобы подсказка в окне на панели Chrome работала сразу.
let timer = 0;
export function scheduleIndex() {
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    const ai = S().ai;
    if (ai.ready && ai.suggest && !ai.busy) void updateIndex(S().lib, ai.model).catch(() => undefined);
  }, 4000);
}
