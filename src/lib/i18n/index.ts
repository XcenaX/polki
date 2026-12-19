// Языки интерфейса: русский и английский.
// Словари лежат по областям в соседних файлах (`./app.ts`, `./dialogs.ts` …): в каждом объект `ru` и объект `en`
// с теми же ключами — TypeScript не даст забыть перевод. Ключи с префиксом области: 'settings.title'.
// Значение — строка с подстановками {name} или функция (для чисел и склонений).
//
//   t('settings.title')                 → строка
//   t('toast.saved', { n: 3 })          → подстановка {n}
//   t('count.books', 5)                 → функция из словаря
import * as common from './common';
import * as views from './views';
import * as dialogs from './dialogs';
import * as library from './library';
import * as popup from './popup';
import * as settings from './settings';
import * as news from './news';

export type Lang = 'ru' | 'en';
export const LANGS: Lang[] = ['ru', 'en'];

const ru = { ...common.ru, ...views.ru, ...dialogs.ru, ...library.ru, ...popup.ru, ...settings.ru, ...news.ru };
const en = { ...common.en, ...views.en, ...dialogs.en, ...library.en, ...popup.en, ...settings.en, ...news.en };
const dicts = { ru, en } as const;

export type Key = keyof typeof ru;
type Value<K extends Key> = (typeof ru)[K];
type Args<K extends Key> = Value<K> extends (...a: infer A) => string ? A : [vars?: Record<string, string | number>];

// Английский словарь той же формы, что русский: используется в файлах словарей.
export type Dict<T> = { [K in keyof T]: T[K] extends (...a: infer A) => string ? (...a: A) => string : string };

let current: Lang = detectLang();

// Язык браузера: русский для ru и соседних языков, где русский понимают; иначе английский.
export function detectLang(): Lang {
  let ui = '';
  try {
    ui = chrome.i18n.getUILanguage();
  } catch {
    ui = navigator.language;
  }
  return /^(ru|uk|be|kk|ky|uz|tg|hy|az)\b/i.test(ui || navigator.language) ? 'ru' : 'en';
}

export const getLang = () => current;

// Есть ли строка с таким ключом (для списков вроде пунктов «Что нового»).
export const has = (key: string): key is Key => key in dicts.ru;

export function setLang(lang: Lang) {
  current = lang;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export function t<K extends Key>(key: K, ...args: Args<K>): string {
  const value = (dicts[current] as Record<string, unknown>)[key] ?? (dicts.ru as Record<string, unknown>)[key];
  if (typeof value === 'function') return (value as (...a: unknown[]) => string)(...args);
  const vars = args[0] as Record<string, string | number> | undefined;
  const text = String(value ?? key);
  return vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : text;
}

// Та же строка на другом языке. Подписи у переключателя языка пишем на «чужом» языке:
// кто не понимает текущий интерфейс, узнаёт кнопку смены языка на своём.
export function tOther<K extends Key>(key: K, ...args: Args<K>): string {
  const saved = current;
  current = current === 'ru' ? 'en' : 'ru';
  try {
    return t(key, ...args);
  } finally {
    current = saved;
  }
}

// Склонение по числу: ru — [1, 2–4, 5+], en — [1, many].
export function plural(n: number, ruForms: [string, string, string], enForms: [string, string]) {
  if (current === 'en') return n === 1 ? enForms[0] : enForms[1];
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return ruForms[2];
  if (b > 1 && b < 5) return ruForms[1];
  if (b === 1) return ruForms[0];
  return ruForms[2];
}

// Форматы даты и чисел под язык.
export const locale = () => (current === 'ru' ? 'ru-RU' : 'en-US');
