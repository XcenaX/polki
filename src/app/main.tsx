import '@fontsource-variable/inter';
import '@fontsource-variable/lora';
import './tokens.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { detectLang, setLang } from '../lib/i18n';
import { upgrade, type Library } from '../lib/model';
import { getPrefs, KEY, loadLibrary, ownRevs, setPrefs } from '../lib/storage';
import { newsFor } from './WhatsNew';
import { App } from './App';
import { useStore } from './store';

// Язык до загрузки библиотеки: в новой библиотеке «Неразобранное» называется на языке интерфейса.
const prefs = await getPrefs();
const lang = prefs.lang ?? detectLang();
setLang(lang);
const lib = await loadLibrary();

// «Что нового»: только тем, кто уже пользовался «Полками» до этой версии (новичкам хватит гайда).
const version = chrome.runtime.getManifest().version;
const news = prefs.guideSeen ? newsFor(prefs.seenVersion, version) : null;
if (!news && prefs.seenVersion !== version) void setPrefs({ seenVersion: version });
const dark = matchMedia('(prefers-color-scheme: dark)').matches;
const theme = prefs.theme ?? (dark ? 'dark' : 'light');
document.documentElement.dataset.theme = theme;
useStore.setState({
  lib,
  theme,
  lang,
  deskOpen: Boolean(prefs.deskOpen),
  recent: Array.isArray(prefs.recent) ? prefs.recent : [],
  guide: !prefs.guideSeen,
  news,
  pinDismissed: Boolean(prefs.pinDismissed),
  backupNudgeDismissed: Boolean(prefs.backupNudgeDismissed),
  ai: { model: 'small', ready: false, progress: null, busy: null, suggest: prefs.aiSuggest !== false, error: null },
});

// Закреплена ли вкладка самой библиотеки — для предложения её закрепить.
const own = await chrome.tabs.getCurrent();
useStore.setState({ ownPinned: own ? Boolean(own.pinned) : null });
chrome.tabs.onUpdated.addListener((id, info) => {
  if (id === own?.id && info.pinned !== undefined) useStore.setState({ ownPinned: info.pinned });
});

// Изменения из всплывающего окна или второй вкладки библиотеки.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.lang?.newValue && changes.lang.newValue !== useStore.getState().lang) {
    setLang(changes.lang.newValue as 'ru' | 'en');
    useStore.setState({ lang: changes.lang.newValue as 'ru' | 'en' });
  }
  if (changes.recent?.newValue) useStore.setState({ recent: changes.recent.newValue as string[] });
  const next = changes[KEY]?.newValue as Library | undefined;
  if (!next || ownRevs.has(next.rev) || next.rev === useStore.getState().lib.rev) return;
  useStore.getState().replace(upgrade(next));
});

// При смене языка приложение собирается заново, чтобы все строки взялись из нового словаря.
function Root() {
  const current = useStore((s) => s.lang);
  return <App key={current} />;
}
createRoot(document.getElementById('root')!).render(<Root />);
// Скачана ли модель ИИ — узнаём после первого кадра, чтобы не задерживать запуск.
void import('./ai').then((m) => {
  void m.refreshAi();
  useStore.subscribe((s, prev) => s.lib !== prev.lib && m.scheduleIndex());
});
// Для отладки и тестов: window.polkiAi в консоли страницы библиотеки.
(window as unknown as Record<string, unknown>).polkiAi = () => import('./ai');
