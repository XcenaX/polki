import { useEffect, useState } from 'react';
import { isSavable } from '../lib/model';
import type { TabInfo } from './actions';
import { S } from './store';

// Открытые вкладки всех обычных окон (кроме самой библиотеки), обновляются на лету.
export function useOpenTabs() {
  const [windows, setWindows] = useState<TabInfo[][]>([]);
  useEffect(() => {
    let alive = true;
    let timer = 0;
    let turn = 0;
    const refresh = async () => {
      const mine = ++turn;
      const own = await chrome.tabs.getCurrent();
      const all = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] });
      if (!alive || mine !== turn) return;
      setWindows(
        all
          .map((w, index) =>
            (w.tabs ?? [])
              .filter((t) => t.id !== own?.id && isSavable(t.url))
              .map((t) => ({ tabId: t.id!, url: t.url!, title: t.title || t.url!, window: index })),
          )
          .filter((tabs) => tabs.length),
      );
    };
    const later = () => {
      clearTimeout(timer);
      timer = window.setTimeout(refresh, 150);
    };
    const onUpdated = (_id: number, info: chrome.tabs.OnUpdatedInfo) => {
      if (info.title || info.url || info.status) later();
    };
    const events = [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onMoved, chrome.tabs.onAttached, chrome.tabs.onDetached] as unknown as chrome.events.Event<() => void>[];
    void refresh();
    events.forEach((e) => e.addListener(later));
    chrome.tabs.onUpdated.addListener(onUpdated);
    return () => {
      alive = false;
      clearTimeout(timer);
      events.forEach((e) => e.removeListener(later));
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, []);
  return windows;
}

// «/» — поиск, Ctrl+K — быстрый переход (в любой раскладке).
export function useHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        S().set({ palette: !S().palette, dialog: null });
        return;
      }
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [role="dialog"], [role="menu"]')) return;
      if (e.key === '/') {
        e.preventDefault();
        document.getElementById('search')?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
