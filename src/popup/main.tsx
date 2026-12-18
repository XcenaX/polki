// Окно кнопки на панели Chrome: три действия, а выбор книги — только после «Сохранить».
import '@fontsource-variable/inter';
import '@fontsource-variable/lora';
import '../app/tokens.css';
import './popup.css';
import { ArrowLeft, BookmarkPlus, Layers, Library as LibraryIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BookChooser, type NewShelf } from '../app/BookChooser';
import type { Suggestion } from '../lib/ai/suggest';
import { Favicon, plural, TABS } from '../app/ui';
import { isSavable, type Library } from '../lib/model';
import { getPrefs, loadLibrary, openLibrary, setPrefs } from '../lib/storage';

interface Page {
  url: string;
  title: string;
}

function Popup() {
  const [lib, setLib] = useState<Library | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [current, setCurrent] = useState<Page | null>(null);
  const [windowPages, setWindowPages] = useState<Page[]>([]);
  const [mode, setMode] = useState<'one' | 'all' | null>(null);
  const [close, setClose] = useState(false);
  const [bySite, setBySite] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    void (async () => {
      const [loaded, prefs, tabs] = await Promise.all([loadLibrary(), getPrefs(), chrome.tabs.query({ currentWindow: true })]);
      if (prefs.theme) document.documentElement.dataset.theme = prefs.theme;
      const pages = (tabs: chrome.tabs.Tab[]) => tabs.filter((t) => isSavable(t.url) && !t.pinned).map((t) => ({ url: t.url!, title: t.title || t.url! }));
      setCurrent(pages(tabs.filter((t) => t.active))[0] ?? null);
      setWindowPages(pages(tabs));
      setRecent(prefs.recent ?? []);
      setClose(Boolean(prefs.popupClose));
      setBySite(Boolean((prefs as { popupBySite?: boolean }).popupBySite));
      setLib(loaded);
    })();
  }, []);
  // Подсказка ИИ для одной вкладки: модель уже скачана в библиотеке, здесь считаем только эту вкладку.
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  useEffect(() => {
    if (mode !== 'one' || !current || !lib) return;
    let alive = true;
    void (async () => {
      const prefs = await getPrefs();
      if (prefs.aiSuggest === false) return;
      const { suggestPlaces } = await import('../lib/ai/suggest');
      const found = await suggestPlaces(lib, 'small', current.title, current.url).catch(() => []);
      if (alive) setSuggestions(found);
    })();
    return () => {
      alive = false;
    };
  }, [mode, current, lib]);
  if (!lib) return null;

  const chosen = mode === 'one' ? (current ? [current] : []) : windowPages;

  const save = async (bookId: string, sectionId: string, newShelf?: NewShelf) => {
    await setPrefs({ popupClose: close, popupBySite: bySite } as never);
    const win = await chrome.windows.getCurrent();
    const result = await chrome.runtime.sendMessage({ type: 'stash', windowId: win.id, sectionId, bookId: bookId || undefined, newShelf, onlyActive: mode === 'one', close, bySite: mode === 'all' && !bookId && bySite });
    setMode(null);
    if (result?.error) setStatus({ text: `Не получилось: ${result.error}`, ok: false });
    else if (!result?.saved) setStatus({ text: 'Нечего сохранять: служебные и закреплённые вкладки не берутся', ok: false });
    else if (!result.added) setStatus({ text: 'Эти вкладки уже стоят в этой книге', ok: false });
    else setStatus({ text: `Сохранено вкладок: ${result.added}`, ok: true });
  };

  if (mode) {
    return (
      <div className="popup choosing">
        <div className="choose-head">
          <button type="button" id="back" className="back" title="Назад" aria-label="Назад" onClick={() => setMode(null)}>
            <ArrowLeft size={18} />
          </button>
          <strong>Куда поставить?</strong>
        </div>
        <div className="chooser-what">
          {chosen.length === 1 ? <Favicon url={chosen[0].url} /> : <Layers size={16} />}
          <span>{chosen.length === 1 ? chosen[0].title : plural(chosen.length, TABS)}</span>
        </div>
        <div className="chooser">
          <BookChooser lib={lib} recent={recent} urls={new Set(chosen.map((p) => p.url))} suggestions={mode === 'one' ? suggestions : []} onChoose={(bookId, sectionId) => void save(bookId, sectionId)} onCreate={(shelf) => void save('', '', shelf)} />
        </div>
        {mode === 'all' && (
          <label className="check">
            <input id="bysite" type="checkbox" checked={bySite} onChange={(e) => setBySite(e.target.checked)} />
            Разложить по сайтам: книга на каждый сайт (при выборе новой книги или шкафа)
          </label>
        )}
        <label className="check">
          <input id="close" type="checkbox" checked={close} onChange={(e) => setClose(e.target.checked)} />
          Закрыть {mode === 'one' ? 'вкладку' : 'вкладки'} после сохранения
        </label>
      </div>
    );
  }

  return (
    <div className="popup">
      <div className="popup-head">
        <img src="icons/48.png" alt="" />
        <strong>Полки</strong>
      </div>
      <button
        type="button"
        id="one"
        className="btn brass"
        disabled={!current}
        title={current ? current.title : 'Служебные и закреплённые вкладки не сохраняются'}
        onClick={() => {
          setStatus(null);
          setMode('one');
        }}
      >
        <BookmarkPlus size={18} /> Сохранить эту вкладку
      </button>
      <button
        type="button"
        id="all"
        className="btn"
        disabled={!windowPages.length}
        onClick={() => {
          setStatus(null);
          setMode('all');
        }}
      >
        <Layers size={18} /> Сохранить все вкладки окна
        {windowPages.length > 0 && <span className="count">{windowPages.length}</span>}
      </button>
      <button
        type="button"
        id="open"
        className="btn"
        onClick={async () => {
          await openLibrary();
          window.close();
        }}
      >
        <LibraryIcon size={18} /> Открыть библиотеку
      </button>
      {status && (
        <p id="status" className={status.ok ? 'ok' : ''} role="status">
          {status.text}
        </p>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Popup />);
