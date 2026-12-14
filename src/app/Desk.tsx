// Стол: открытые вкладки браузера лежат листками, их можно поставить в книгу щелчком или перетаскиванием.
import { useDraggable } from '@dnd-kit/core';
import { Check, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { host, titleOf } from '../lib/model';
import { addTabs, currentSection, sectionName, setCloseAdded, setDesk, type TabInfo } from './actions';
import { did } from './dnd';
import { S, useStore } from './store';
import { cls, Favicon, IconButton, plural, TABS } from './ui';

export function Desk({ windows }: { windows: TabInfo[][] }) {
  const lib = useStore((s) => s.lib);
  const target = useStore((s) => s.target);
  useStore((s) => s.view); // раздел по умолчанию зависит от того, какой шкаф открыт
  const closeAdded = useStore((s) => s.closeAdded);
  const [filter, setFilter] = useState('');
  const saved = useMemo(() => new Set(lib.groups.flatMap((g) => g.links.map((l) => l.url))), [lib]);

  useEffect(() => {
    if (target && !lib.groups.some((g) => g.id === target)) S().set({ target: '' });
  }, [lib, target]);

  const f = filter.trim().toLowerCase();
  const shown = windows
    .map((tabs) => ({ index: tabs[0].window, tabs: tabs.filter((t) => !f || `${t.title} ${t.url}`.toLowerCase().includes(f)) }))
    .filter((w) => w.tabs.length);

  return (
    <aside className="desk" aria-label="Стол">
      <div className="desk-head">
        <div>
          <h2>Стол</h2>
          <p>Открытые вкладки браузера</p>
        </div>
        <IconButton id="close-desk" icon={X} label="Убрать стол" size={18} onClick={() => setDesk(false)} />
      </div>

      <label className="field">
        <span>Куда ставить</span>
        <select id="target" value={target} onChange={(e) => S().set({ target: e.target.value })}>
          <option value="">＋ Новая книга · {sectionName(lib, currentSection())}</option>
          {lib.sections.map((s) => {
            const books = lib.groups.filter((g) => g.sectionId === s.id);
            return books.length ? (
              <optgroup key={s.id} label={`${s.icon} ${s.name}`}>
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {titleOf(b)}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </select>
      </label>

      <label className="search small">
        <Search size={15} aria-hidden />
        <input id="tab-filter" type="search" placeholder="Найти среди открытых" autoComplete="off" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </label>
      <label className="check">
        <input id="close-added" type="checkbox" checked={closeAdded} onChange={(e) => setCloseAdded(e.target.checked)} />
        Убирать со стола после добавления
      </label>

      <div className="slips">
        {shown.map(({ index, tabs }) => (
          <div className="window" key={index}>
            <div className="window-head">
              <span>
                Окно {index + 1} · {plural(tabs.length, TABS)}
              </span>
              <button type="button" className="link-btn" onClick={() => void addTabs(tabs, target)}>
                Все в книгу
              </button>
            </div>
            {tabs.map((tab) => (
              <Slip key={tab.tabId} tab={tab} saved={saved.has(tab.url)} />
            ))}
          </div>
        ))}
        {!shown.length && <p className="desk-empty">{f ? 'Таких вкладок нет.' : 'Стол пуст: открытых вкладок нет.'}</p>}
      </div>
      <p className="hint">Нажмите на листок — он встанет в выбранную книгу. Или перетащите его на полку.</p>
    </aside>
  );
}

function Slip({ tab, saved }: { tab: TabInfo; saved: boolean }) {
  const target = useStore((s) => s.target);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: did('tab', tab.tabId), data: { kind: 'tab', tab } });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={cls('slip', isDragging && 'ghost')}
      title={tab.url}
      {...attributes}
      {...listeners}
      onClick={() => void addTabs([tab], target)}
    >
      <Favicon url={tab.url} />
      <span className="slip-text">
        <span className="slip-title">{tab.title}</span>
        <span className="slip-host">{host(tab.url)}</span>
      </span>
      {saved ? (
        <span className="saved" title="Уже стоит на полке">
          <Check size={16} />
        </span>
      ) : (
        <span className="add" aria-hidden>
          <Plus size={16} />
        </span>
      )}
    </button>
  );
}
