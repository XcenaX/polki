import '@fontsource-variable/inter';
import '@fontsource-variable/lora';
import './tokens.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { upgrade, type Library } from '../lib/model';
import { getPrefs, KEY, loadLibrary, ownRevs } from '../lib/storage';
import { App } from './App';
import { useStore } from './store';

const [lib, prefs] = await Promise.all([loadLibrary(), getPrefs()]);
const dark = matchMedia('(prefers-color-scheme: dark)').matches;
const theme = prefs.theme ?? (dark ? 'dark' : 'light');
document.documentElement.dataset.theme = theme;
useStore.setState({
  lib,
  theme,
  deskOpen: Boolean(prefs.deskOpen),
  recent: Array.isArray(prefs.recent) ? prefs.recent : [],
  guide: !prefs.guideSeen,
  pinDismissed: Boolean(prefs.pinDismissed),
  backupNudgeDismissed: Boolean(prefs.backupNudgeDismissed),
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
  if (changes.recent?.newValue) useStore.setState({ recent: changes.recent.newValue as string[] });
  const next = changes[KEY]?.newValue as Library | undefined;
  if (!next || ownRevs.has(next.rev) || next.rev === useStore.getState().lib.rev) return;
  useStore.getState().replace(upgrade(next));
});

createRoot(document.getElementById('root')!).render(<App />);
