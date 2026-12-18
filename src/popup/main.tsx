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
import { Favicon } from '../app/ui';
import { detectLang, setLang, t, type Lang } from '../lib/i18n';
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
    await setPrefs({ popupClose: close });
    const win = await chrome.windows.getCurrent();
    const result = await chrome.runtime.sendMessage({ type: 'stash', windowId: win.id, sectionId, bookId: bookId || undefined, newShelf, onlyActive: mode === 'one', close });
    setMode(null);
    if (result?.error) setStatus({ text: t('popup.failed', { error: result.error }), ok: false });
    else if (!result?.saved) setStatus({ text: t('popup.nothing'), ok: false });
    else if (!result.added) setStatus({ text: t('popup.already'), ok: false });
    else setStatus({ text: t('popup.saved', { n: result.added }), ok: true });
  };

  if (mode) {
    return (
      <div className="popup choosing">
        <div className="choose-head">
          <button type="button" id="back" className="back" title={t('popup.back')} aria-label={t('popup.back')} onClick={() => setMode(null)}>
            <ArrowLeft size={18} />
          </button>
          <strong>{t('popup.where')}</strong>
        </div>
        <div className="chooser-what">
          {chosen.length === 1 ? <Favicon url={chosen[0].url} /> : <Layers size={16} />}
          <span>{chosen.length === 1 ? chosen[0].title : t('popup.tabs', chosen.length)}</span>
        </div>
        <div className="chooser">
          <BookChooser lib={lib} recent={recent} urls={new Set(chosen.map((p) => p.url))} suggestions={mode === 'one' ? suggestions : []} onChoose={(bookId, sectionId) => void save(bookId, sectionId)} onCreate={(shelf) => void save('', '', shelf)} />
        </div>
        <label className="check">
          <input id="close" type="checkbox" checked={close} onChange={(e) => setClose(e.target.checked)} />
          {mode === 'one' ? t('popup.closeOne') : t('popup.closeAll')}
        </label>
      </div>
    );
  }

  return (
    <div className="popup">
      <div className="popup-head">
        <img src="icons/48.png" alt="" />
        <strong>{t('popup.title')}</strong>
      </div>
      <button
        type="button"
        id="one"
        className="btn brass"
        disabled={!current}
        title={current ? current.title : t('popup.cantSave')}
        onClick={() => {
          setStatus(null);
          setMode('one');
        }}
      >
        <BookmarkPlus size={18} /> {t('popup.saveOne')}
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
        <Layers size={18} /> {t('popup.saveAll')}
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
        <LibraryIcon size={18} /> {t('popup.open')}
      </button>
      {status && (
        <p id="status" className={status.ok ? 'ok' : ''} role="status">
          {status.text}
        </p>
      )}
    </div>
  );
}

// Язык до первой отрисовки: выбранный в библиотеке (ключ lang), иначе язык браузера.
void (async () => {
  const stored = (await chrome.storage.local.get('lang')).lang as Lang | undefined;
  setLang(stored === 'ru' || stored === 'en' ? stored : detectLang());
  createRoot(document.getElementById('root')!).render(<Popup />);
})();
