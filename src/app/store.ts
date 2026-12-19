import { produce, setAutoFreeze } from 'immer';
import { create } from 'zustand';
import type { ModelKey } from '../lib/ai/engine';
import type { Plan } from '../lib/ai/plan';
import { getLang, type Lang } from '../lib/i18n';
import { emptyLibrary, type Library } from '../lib/model';
import { saveLibrary } from '../lib/storage';

// Без заморозки: сохранение проставляет rev прямо в объект библиотеки.
setAutoFreeze(false);

export interface TabInfo {
  tabId: number;
  url: string;
  title: string;
  window: number;
}

// view: 'all' | 'trash' (архив) | 'settings' | id раздела
export type DialogState =
  | { kind: 'book'; bookId?: string; sectionId?: string }
  | { kind: 'section'; sectionId?: string }
  | { kind: 'link'; bookId: string; linkId: string }
  | { kind: 'import' }
  | { kind: 'contacts' }
  | { kind: 'backup' }
  | { kind: 'ai' }
  | { kind: 'ai-plan'; plan: Plan; source: AiPlanSource; items: Record<string, { title: string; url: string }> }
  | { kind: 'delete-section'; sectionId: string }
  | { kind: 'place'; tabs: TabInfo[] }
  | { kind: 'pick-tabs'; bookId: string }
  | { kind: 'confirm'; title: string; text: string; confirm: string; danger?: boolean; action: () => void };

export type AiPlanSource = 'inbox' | 'tabs';

// ИИ-раскладка: какая модель выбрана, скачана ли, идёт ли загрузка (0..1) или работа.
export interface AiState {
  model: ModelKey;
  ready: boolean;
  progress: number | null;
  busy: string | null;
  suggest: boolean;
  error: string | null;
}

export interface Toast {
  id: number;
  text: string;
  undo: boolean;
}

export interface Store {
  lib: Library;
  undo: Library | null;
  toast: Toast | null;
  view: string;
  query: string;
  deskOpen: boolean;
  openTabs: TabInfo[];
  recent: string[];
  flash: string;
  dialog: DialogState | null;
  palette: boolean;
  guide: boolean;
  guideStep: number;
  news: string | null;
  ownPinned: boolean | null;
  pinDismissed: boolean;
  backupNudgeDismissed: boolean;
  theme: 'light' | 'dark';
  lang: Lang;
  ai: AiState;
  update: (mutate: (lib: Library) => void, message?: string) => void;
  replace: (lib: Library) => void;
  undoLast: () => void;
  notify: (text: string, undo?: boolean) => void;
  set: (patch: Partial<Store>) => void;
}

export const useStore = create<Store>()((set, get) => ({
  lib: emptyLibrary(),
  undo: null,
  toast: null,
  view: 'all',
  query: '',
  deskOpen: false,
  openTabs: [],
  recent: [],
  flash: '',
  dialog: null,
  palette: false,
  guide: false,
  guideStep: 0,
  news: null,
  ownPinned: null,
  pinDismissed: false,
  backupNudgeDismissed: false,
  theme: 'dark',
  lang: getLang(),
  ai: { model: 'small', ready: false, progress: null, busy: null, suggest: true, error: null },

  // Любое изменение библиотеки идёт здесь. immer копирует только изменённые книги и шкафы,
  // остальные остаются теми же объектами — и React не перерисовывает их. С сообщением можно отменить.
  update(mutate, message) {
    const before = get().lib;
    const next = produce(before, (draft) => {
      mutate(draft);
    });
    if (next === before) return;
    set(message ? { lib: next, undo: before, toast: { id: Date.now(), text: message, undo: true } } : { lib: next });
    void saveLibrary(next);
  },
  replace(lib) {
    set({ lib, undo: null, toast: null });
  },
  undoLast() {
    const undo = get().undo;
    if (!undo) return;
    set({ lib: undo, undo: null, toast: null });
    void saveLibrary(undo);
  },
  notify(text, undo = false) {
    set({ toast: { id: Date.now(), text, undo } });
  },
  set(patch) {
    set(patch);
  },
}));

export const S = () => useStore.getState();
