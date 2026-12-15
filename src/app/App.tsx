import { CircleCheck, Command, PanelRight, Plus, Search } from 'lucide-react';
import { useEffect } from 'react';
import { linkCount } from '../lib/model';
import { newBook, setDesk } from './actions';
import { Desk } from './Desk';
import { BackupNudge, backupActive, useBackup } from './Backup';
import { AiBusy } from './AiPanels';
import { Guide, PinOffer } from './Guide';
import { Dialogs } from './Dialogs';
import { DndProvider } from './dnd';
import { useHotkeys, useOpenTabs } from './hooks';
import { Palette } from './Palette';
import { Sidebar } from './Sidebar';
import { Stacks } from './Stacks';
import { S, useStore } from './store';
import { BOOKS, cls, LINKS, plural, SECTIONS } from './ui';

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
  const books = section ? lib.groups.filter((g) => g.sectionId === section.id) : lib.groups;

  let icon = '📚';
  let title = 'Вся библиотека';
  let sub = `${plural(lib.sections.length, SECTIONS)} · ${plural(lib.groups.length, BOOKS)} · ${plural(linkCount(lib.groups), LINKS)}`;
  if (section) {
    icon = section.icon;
    title = section.name;
    sub = `${plural(books.length, BOOKS)} · ${plural(linkCount(books), LINKS)}`;
  } else if (view === 'trash') {
    icon = '🗃️';
    title = 'Архив';
    sub = 'Удалённое за последние 30 дней — можно вернуть на полку';
  } else if (view === 'settings') {
    icon = '⚙️';
    title = 'Настройки';
    sub = 'Резервные копии, импорт, оформление и связь с разработчиком';
  }

  return (
    <header className="topbar">
      <div className="heading">
        <h1>
          <span aria-hidden>{icon}</span>
          {title}
        </h1>
        <p>{sub}</p>
      </div>
      <label className="search">
        <Search size={17} aria-hidden />
        <input
          id="search"
          type="search"
          placeholder="Искать на полках"
          autoComplete="off"
          value={query}
          onChange={(e) => S().set({ query: e.target.value })}
          onKeyDown={(e) => e.key === 'Escape' && S().set({ query: '' })}
        />
        <kbd>/</kbd>
      </label>
      <button type="button" id="palette-btn" className="btn quiet-btn" title="Быстрый переход: книги, ссылки, действия" onClick={() => S().set({ palette: true })}>
        <Command size={15} /> <kbd>Ctrl K</kbd>
      </button>
      <button type="button" id="add-book" className="btn" onClick={() => newBook()}>
        <Plus size={17} /> Книга
      </button>
      <button type="button" id="toggle-desk" className={cls('btn brass', deskOpen && 'pressed')} aria-pressed={deskOpen} onClick={() => setDesk(!deskOpen)}>
        <PanelRight size={17} /> Стол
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
          Отменить
        </button>
      )}
    </div>
  );
}
