// Окна выбора с поиском: «Куда поставить?» (вкладки со стола → книга)
// и «Добавить вкладку» (книга → открытые вкладки). Enter выбирает первый подходящий вариант.
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { Check, Layers, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { host, titleOf } from '../lib/model';
import type { Suggestion } from '../lib/ai/suggest';
import { addTabs, addTabsToNewShelf, type TabInfo } from './actions';
import { BookChooser } from './BookChooser';
import { useStore } from './store';
import { Favicon, plural, TABS, wordsFilter } from './ui';

function SearchInput({ placeholder }: { placeholder: string }) {
  return (
    <div className="cmd-search">
      <Search size={17} aria-hidden />
      <Command.Input autoFocus placeholder={placeholder} />
    </div>
  );
}

const Hint = () => <p className="chooser-hint">↑ ↓ выбрать · Enter — готово · Esc — закрыть</p>;

export function PlaceForm({ tabs, close }: { tabs: TabInfo[]; close: () => void }) {
  const lib = useStore((s) => s.lib);
  const recent = useStore((s) => s.recent);
  const ready = useStore((s) => s.ai.ready && s.ai.suggest);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  useEffect(() => {
    if (!ready || tabs.length !== 1) return;
    let alive = true;
    void import('./ai').then((m) => m.suggestFor(tabs[0].title, tabs[0].url)).then((s) => alive && setSuggestions(s), () => undefined);
    return () => {
      alive = false;
    };
  }, [ready, tabs]);
  return (
    <div className="chooser">
      <Dialog.Title>Куда поставить?</Dialog.Title>
      <div className="chooser-what">
        {tabs.length === 1 ? <Favicon url={tabs[0].url} /> : <Layers size={16} />}
        <span>{tabs.length === 1 ? tabs[0].title : plural(tabs.length, TABS)}</span>
      </div>
      <BookChooser
        lib={lib}
        recent={recent}
        urls={new Set(tabs.map((t) => t.url))}
        suggestions={suggestions}
        onCreate={(shelf) => {
          close();
          addTabsToNewShelf(tabs, shelf);
        }}
        onChoose={(bookId, sectionId) => {
          close();
          addTabs(tabs, bookId, undefined, sectionId);
        }}
      />
      <Hint />
    </div>
  );
}

export function PickTabsForm({ bookId, close }: { bookId: string; close: () => void }) {
  const lib = useStore((s) => s.lib);
  const openTabs = useStore((s) => s.openTabs);
  const book = lib.groups.find((g) => g.id === bookId);
  if (!book) return null;
  const saved = new Set(book.links.map((l) => l.url));
  const fresh = openTabs.filter((t) => !saved.has(t.url));
  const add = (tabs: TabInfo[]) => {
    close();
    addTabs(tabs, bookId);
  };
  const windows = [...new Set(openTabs.map((t) => t.window))];

  return (
    <div className="chooser">
      <Dialog.Title>Добавить в «{titleOf(book)}»</Dialog.Title>
      <Command label="Открытые вкладки" loop filter={wordsFilter}>
        <SearchInput placeholder="Найти среди открытых вкладок…" />
        <Command.List>
          <Command.Empty>{openTabs.length ? 'Ничего не нашлось' : 'Открытых вкладок нет'}</Command.Empty>
          {fresh.length > 1 && (
            <Command.Group heading="Сразу все">
              <Command.Item value="все открытые вкладки сразу" onSelect={() => add(fresh)}>
                <Layers size={16} />
                <span className="cmd-title">Все открытые вкладки</span>
                <span className="cmd-sub">{plural(fresh.length, TABS)}</span>
              </Command.Item>
            </Command.Group>
          )}
          {windows.map((w) => (
            <Command.Group key={w} heading={windows.length > 1 ? `Окно ${w + 1}` : 'Открытые вкладки'}>
              {openTabs
                .filter((t) => t.window === w)
                .map((t) => (
                  <Command.Item key={t.tabId} value={`${t.title} ${t.url} ${t.tabId}`} onSelect={() => add([t])}>
                    <Favicon url={t.url} />
                    <span className="cmd-title">{t.title}</span>
                    <span className="cmd-sub">
                      {saved.has(t.url) ? (
                        <>
                          <Check size={13} /> уже в книге
                        </>
                      ) : (
                        host(t.url)
                      )}
                    </span>
                  </Command.Item>
                ))}
            </Command.Group>
          ))}
        </Command.List>
      </Command>
      <Hint />
    </div>
  );
}
