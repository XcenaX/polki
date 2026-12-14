import '@fontsource-variable/inter';
import '@fontsource-variable/lora';
import '../app/tokens.css';
import './popup.css';
import { BookmarkPlus, Layers, Library as LibraryIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { INBOX, titleOf, type Library } from '../lib/model';
import { getPrefs, loadLibrary, setPrefs } from '../lib/storage';

function Popup() {
  const [lib, setLib] = useState<Library | null>(null);
  const [section, setSection] = useState(INBOX);
  const [book, setBook] = useState('');
  const [close, setClose] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    void (async () => {
      const [loaded, prefs] = await Promise.all([loadLibrary(), getPrefs()]);
      if (prefs.theme) document.documentElement.dataset.theme = prefs.theme;
      const sec = loaded.sections.some((s) => s.id === prefs.popupSection) ? prefs.popupSection! : INBOX;
      setSection(sec);
      setBook(loaded.groups.some((g) => g.id === prefs.popupBook && g.sectionId === sec) ? prefs.popupBook! : '');
      setClose(Boolean(prefs.popupClose));
      setLib(loaded);
    })();
  }, []);
  if (!lib) return null;

  const books = lib.groups.filter((g) => g.sectionId === section);
  const stash = async (onlyActive: boolean) => {
    await setPrefs({ popupSection: section, popupBook: book, popupClose: close });
    const win = await chrome.windows.getCurrent();
    const result = await chrome.runtime.sendMessage({ type: 'stash', windowId: win.id, sectionId: section, bookId: book || undefined, onlyActive, close });
    if (result?.error) setStatus({ text: `Не получилось: ${result.error}`, ok: false });
    else if (!result?.saved) setStatus({ text: 'Нечего сохранять: служебные и закреплённые вкладки не берутся', ok: false });
    else if (!result.added) setStatus({ text: 'Эти вкладки уже стоят в этой книге', ok: false });
    else setStatus({ text: `Сохранено вкладок: ${result.added}`, ok: true });
  };

  return (
    <div className="popup">
      <div className="popup-head">
        <img src="icons/48.png" alt="" />
        <div>
          <strong>Полки</strong>
          <small>поставить вкладки на полку</small>
        </div>
      </div>
      <label className="field">
        <span>Шкаф</span>
        <select id="section" value={section} onChange={(e) => { setSection(e.target.value); setBook(''); }}>
          {lib.sections.map((s) => (
            <option key={s.id} value={s.id}>{s.icon} {s.name}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Книга</span>
        <select id="book" value={book} onChange={(e) => setBook(e.target.value)}>
          <option value="">＋ Новая книга</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>{titleOf(b)}</option>
          ))}
        </select>
      </label>
      <button type="button" id="one" className="btn brass" onClick={() => void stash(true)}>
        <BookmarkPlus size={17} /> Сохранить эту вкладку
      </button>
      <button type="button" id="all" className="btn" onClick={() => void stash(false)}>
        <Layers size={17} /> Сохранить все вкладки окна
      </button>
      <label className="check">
        <input id="close" type="checkbox" checked={close} onChange={(e) => setClose(e.target.checked)} />
        Закрывать после сохранения
      </label>
      <p id="status" className={status?.ok ? 'ok' : ''} role="status">{status?.text}</p>
      <button
        type="button"
        id="open"
        className="open-lib"
        onClick={async () => {
          await chrome.tabs.create({ url: chrome.runtime.getURL('app.html') });
          window.close();
        }}
      >
        <LibraryIcon size={16} /> Открыть библиотеку
      </button>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Popup />);
