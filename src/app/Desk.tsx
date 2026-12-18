// Стол: открытые вкладки браузера лежат листками. Щелчок открывает окно «Куда поставить?»,
// листок можно и сразу перетащить на полку или в книгу.
import { useDraggable } from '@dnd-kit/core';
import { Check, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { t } from '../lib/i18n';
import { host } from '../lib/model';
import { placeTabs, setDesk, type TabInfo } from './actions';
import { did } from './dnd';
import { useStore } from './store';
import { cls, Favicon, IconButton, plural, TABS } from './ui';

export function Desk({ windows }: { windows: TabInfo[][] }) {
  const lib = useStore((s) => s.lib);
  const [filter, setFilter] = useState('');
  const saved = useMemo(() => new Set(lib.groups.flatMap((g) => g.links.map((l) => l.url))), [lib]);

  const f = filter.trim().toLowerCase();
  const shown = windows
    .map((tabs) => ({ index: tabs[0].window, tabs: tabs.filter((t) => !f || `${t.title} ${t.url}`.toLowerCase().includes(f)) }))
    .filter((w) => w.tabs.length);

  return (
    <aside className="desk" aria-label={t('common.desk')}>
      <div className="desk-head">
        <div>
          <h2>{t('common.desk')}</h2>
          <p>{t('desk.subtitle')}</p>
        </div>
        <IconButton id="close-desk" icon={X} label={t('desk.close')} size={18} onClick={() => setDesk(false)} />
      </div>

      <label className="search small">
        <Search size={15} aria-hidden />
        <input id="tab-filter" type="search" placeholder={t('desk.filter')} autoComplete="off" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </label>

      <div className="slips">
        {shown.map(({ index, tabs }) => (
          <div className="window" key={index}>
            <div className="window-head">
              <span>
                {t('desk.window', { n: index + 1 })} · {plural(tabs.length, TABS)}
              </span>
              <button type="button" className="link-btn" onClick={() => placeTabs(tabs)}>
                {t('desk.allToBook')}
              </button>
            </div>
            {tabs.map((tab) => (
              <Slip key={tab.tabId} tab={tab} saved={saved.has(tab.url)} />
            ))}
          </div>
        ))}
        {!shown.length && <p className="desk-empty">{f ? t('desk.noMatch') : t('desk.empty')}</p>}
      </div>
    </aside>
  );
}

function Slip({ tab, saved }: { tab: TabInfo; saved: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: did('tab', tab.tabId), data: { kind: 'tab', tab } });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={cls('slip', isDragging && 'ghost')}
      title={`${tab.title}\n${tab.url}`}
      {...attributes}
      {...listeners}
      onClick={() => placeTabs([tab])}
    >
      <Favicon url={tab.url} />
      <span className="slip-text">
        <span className="slip-title">{tab.title}</span>
        <span className="slip-host">{host(tab.url)}</span>
      </span>
      {saved ? (
        <span className="saved" title={t('desk.saved')}>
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
