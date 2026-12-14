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
useStore.setState({ lib, theme, deskOpen: Boolean(prefs.deskOpen), closeAdded: Boolean(prefs.closeAdded) });

// Изменения из всплывающего окна или второй вкладки библиотеки.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const next = changes[KEY]?.newValue as Library | undefined;
  if (!next || ownRevs.has(next.rev) || next.rev === useStore.getState().lib.rev) return;
  useStore.getState().replace(upgrade(next));
});

createRoot(document.getElementById('root')!).render(<App />);
