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
  closeAdded?: boolean;
  popupSection?: string;
  popupBook?: string;
  popupClose?: boolean;
}

export async function getPrefs(): Promise<Prefs> {
  return (await chrome.storage.local.get(['theme', 'deskOpen', 'closeAdded', 'popupSection', 'popupBook', 'popupClose'])) as Prefs;
}

export const setPrefs = (patch: Prefs) => chrome.storage.local.set(patch);
