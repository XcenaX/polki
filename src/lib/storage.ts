import { emptyLibrary, normalize, uid, upgrade, type Library } from './model';

export const KEY = 'polki';

// Свои сохранения помечаем, чтобы не принять их за изменения из другой вкладки.
export const ownRevs = new Set<string>();

export async function saveLibrary(lib: Library) {
  lib.rev = uid();
  ownRevs.add(lib.rev);
  await chrome.storage.local.set({ [KEY]: lib });
}

export async function loadLibrary(): Promise<Library> {
  const stored = (await chrome.storage.local.get(KEY))[KEY] as Library | undefined;
  if (stored) {
    const old = (stored as { version?: number }).version !== 2;
    const lib = upgrade(stored);
    if (old) await saveLibrary(lib);
    return lib;
  }
  // Первый запуск: если рядом лежит перенесённая из OneTab копия, берём её.
  let lib = emptyLibrary();
  try {
    const response = await fetch(chrome.runtime.getURL('seed.json'));
    if (response.ok) lib = normalize(await response.json());
  } catch {
    // копии нет, начинаем с пустой библиотеки
  }
  await saveLibrary(lib);
  return lib;
}

export interface Prefs {
  theme?: 'light' | 'dark';
  deskOpen?: boolean;
  recent?: string[];
  guideSeen?: boolean;
  pinLibrary?: boolean;
  pinDismissed?: boolean;
  backupNudgeDismissed?: boolean;
  popupSection?: string;
  popupBook?: string;
  popupClose?: boolean;
  aiModel?: 'small';
  aiSuggest?: boolean;
  lang?: 'ru' | 'en';
  seenVersion?: string;
}

export async function getPrefs(): Promise<Prefs> {
  return (await chrome.storage.local.get(['theme', 'deskOpen', 'recent', 'guideSeen', 'pinLibrary', 'pinDismissed', 'backupNudgeDismissed', 'popupClose', 'aiModel', 'aiSuggest', 'lang', 'seenVersion'])) as Prefs;
}

// Недавние книги — первыми в списках «Куда поставить?».
export async function rememberBook(bookId: string) {
  const { recent = [] } = await getPrefs();
  const next = [bookId, ...recent.filter((id) => id !== bookId)].slice(0, 5);
  await setPrefs({ recent: next });
  return next;
}

// Открыть библиотеку: переключиться на уже открытую вкладку, а не плодить новые.
export async function openLibrary() {
  const url = chrome.runtime.getURL('app.html');
  const [tab] = await chrome.tabs.query({ url: url + '*' });
  if (tab?.id) {
    await chrome.tabs.update(tab.id, { active: true });
    if (tab.windowId) await chrome.windows.update(tab.windowId, { focused: true });
    return;
  }
  const { pinLibrary } = await getPrefs();
  await chrome.tabs.create({ url, pinned: Boolean(pinLibrary) });
}

export const setPrefs = (patch: Prefs) => chrome.storage.local.set(patch);
