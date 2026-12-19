import { CircleCheck, Command, PanelRight, Search } from 'lucide-react';
import { useEffect } from 'react';
import { sectionTitle } from '../lib/model';
import { t } from '../lib/i18n';
import { setDesk } from './actions';
import { Desk } from './Desk';
import { BackupNudge, backupActive, useBackup } from './Backup';
import { AiBusy } from './AiPanels';
import { Guide, PinOffer } from './Guide';
import { WhatsNew } from './WhatsNew';
import { Dialogs } from './Dialogs';
import { DndProvider } from './dnd';
import { useHotkeys, useOpenTabs } from './hooks';
import { Palette } from './Palette';
import { Sidebar } from './Sidebar';
import { Stacks } from './Stacks';
import { S, useStore } from './store';
import { cls } from './ui';

export function App() {
  const theme = useStore((s) => s.theme);
  const deskOpen = useStore((s) => s.deskOpen);
  const windows = useOpenTabs();
  useHotkeys();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const openCount = windows.reduce((n, w) => n + w.length, 0);
  useEffect(() => S().set({ openTabs: windows.flat() }), [windows]);

  return (
    <DndProvider>
      <div className={cls('room', deskOpen && 'with-desk')}>
        <Sidebar />
        <main className="hall">
          <Topbar openCount={openCount} />
          <Nudges />
          <div className="stacks" id="stacks">
            <Stacks />
          </div>
        </main>
        {deskOpen && <Desk windows={windows} />}
      </div>
      <Dialogs />
      <Palette />
      <Guide />
      <WhatsNew />
      <Toast />
      <AiBusy />
    </DndProvider>
  );
}

// Одно напоминание за раз: сначала резервные копии (важнее), потом закрепление вкладки.
function Nudges() {
  const backup = useBackup();
  const dismissed = useStore((s) => s.backupNudgeDismissed);
  return !backupActive(backup) && !dismissed ? <BackupNudge /> : <PinOffer />;
}

function Topbar({ openCount }: { openCount: number }) {
  const lib = useStore((s) => s.lib);
  const view = useStore((s) => s.view);
  const query = useStore((s) => s.query);
  const deskOpen = useStore((s) => s.deskOpen);
  const section = lib.sections.find((s) => s.id === view);

  let icon = '📚';
  let title = t('common.allLibrary');
  if (section) {
    icon = section.icon;
    title = sectionTitle(section);
  } else if (view === 'trash') {
    icon = '🗃️';
    title = t('common.archive');
  } else if (view === 'settings') {
    icon = '⚙️';
    title = t('common.settings');
  }

  return (
    <header className="topbar">
      <div className="heading">
        <h1>
          <span aria-hidden>{icon}</span>
          {title}
        </h1>
      </div>
      <label className="search">
        <Search size={17} aria-hidden />
        <input
          id="search"
          type="search"
          placeholder={t('app.searchPlaceholder')}
          autoComplete="off"
          value={query}
          onChange={(e) => S().set({ query: e.target.value })}
          onKeyDown={(e) => e.key === 'Escape' && S().set({ query: '' })}
        />
        <kbd>/</kbd>
      </label>
      <button type="button" id="palette-btn" className="btn quiet-btn" title={t('app.paletteTitle')} onClick={() => S().set({ palette: true })}>
        <Command size={15} /> <kbd>Ctrl K</kbd>
      </button>
      <button type="button" id="toggle-desk" className={cls('btn brass', deskOpen && 'pressed')} aria-pressed={deskOpen} onClick={() => setDesk(!deskOpen)}>
        <PanelRight size={17} /> {t('common.desk')}
        {openCount > 0 && (
          <span className="badge" id="open-count">
            {openCount}
          </span>
        )}
      </button>
    </header>
  );
}

function Toast() {
  const toast = useStore((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => S().set({ toast: null }), 7000);
    return () => clearTimeout(timer);
  }, [toast]);
  if (!toast) return null;
  return (
    <div className="toast" role="status" key={toast.id}>
      <CircleCheck size={18} aria-hidden />
      <span id="toast-text">{toast.text}</span>
      {toast.undo && (
        <button type="button" id="undo" onClick={() => S().undoLast()}>
          {t('app.undo')}
        </button>
      )}
    </div>
  );
}
