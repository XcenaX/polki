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
import { Favicon, wordsFilter } from './ui';
import { t } from '../lib/i18n';

function SearchInput({ placeholder }: { placeholder: string }) {
  return (
    <div className="cmd-search">
      <Search size={17} aria-hidden />
      <Command.Input autoFocus placeholder={placeholder} />
    </div>
  );
}

const Hint = () => <p className="chooser-hint">{t('pickers.hint')}</p>;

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
      <Dialog.Title>{t('pickers.placeTitle')}</Dialog.Title>
      <div className="chooser-what">
        {tabs.length === 1 ? <Favicon url={tabs[0].url} /> : <Layers size={16} />}
        <span>{tabs.length === 1 ? tabs[0].title : t('pickers.nTabs', tabs.length)}</span>
      </div>
      <BookChooser
        lib={lib}
        recent={recent}
        urls={new Set(tabs.map((tab) => tab.url))}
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
  const fresh = openTabs.filter((tab) => !saved.has(tab.url));
  const add = (tabs: TabInfo[]) => {
    close();
    addTabs(tabs, bookId);
  };
  const windows = [...new Set(openTabs.map((tab) => tab.window))];

  return (
    <div className="chooser">
      <Dialog.Title>{t('pickers.addTo', { name: titleOf(book) })}</Dialog.Title>
      <Command label={t('pickers.openTabs')} loop filter={wordsFilter}>
        <SearchInput placeholder={t('pickers.searchTabs')} />
        <Command.List>
          <Command.Empty>{t(openTabs.length ? 'pickers.notFound' : 'pickers.noTabs')}</Command.Empty>
          {fresh.length > 1 && (
            <Command.Group heading={t('pickers.allAtOnce')}>
              <Command.Item value={`все открытые вкладки сразу ${t('pickers.allOpenTabs').toLowerCase()}`} onSelect={() => add(fresh)}>
                <Layers size={16} />
                <span className="cmd-title">{t('pickers.allOpenTabs')}</span>
                <span className="cmd-sub">{t('pickers.nTabs', fresh.length)}</span>
              </Command.Item>
            </Command.Group>
          )}
          {windows.map((w) => (
            <Command.Group key={w} heading={windows.length > 1 ? t('pickers.window', { n: w + 1 }) : t('pickers.openTabs')}>
              {openTabs
                .filter((tab) => tab.window === w)
                .map((tab) => (
                  <Command.Item key={tab.tabId} value={`${tab.title} ${tab.url} ${tab.tabId}`} onSelect={() => add([tab])}>
                    <Favicon url={tab.url} />
                    <span className="cmd-title">{tab.title}</span>
                    <span className="cmd-sub">
                      {saved.has(tab.url) ? (
                        <>
                          <Check size={13} /> {t('pickers.inBook')}
                        </>
                      ) : (
                        host(tab.url)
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
