// Смена языка интерфейса: сразу в памяти, в сторе (перерисует приложение) и в настройках.
import { setLang, type Lang } from '../lib/i18n';
import { setPrefs } from '../lib/storage';
import { S } from './store';

export function chooseLang(lang: Lang) {
  setLang(lang);
  S().set({ lang });
  void setPrefs({ lang });
}
