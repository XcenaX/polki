import type { Dict } from './index';
import { plural } from './index';

export const ru = {
  'popup.title': 'Полки',
  'popup.back': 'Назад',
  'popup.where': 'Куда поставить?',
  'popup.tabs': (n: number) => `${n} ${plural(n, ['вкладка', 'вкладки', 'вкладок'], ['tab', 'tabs'])}`,
  'popup.closeOne': 'Закрыть вкладку после сохранения',
  'popup.closeAll': 'Закрыть вкладки после сохранения',
  'popup.saveOne': 'Сохранить эту вкладку',
  'popup.saveAll': 'Сохранить все вкладки окна',
  'popup.open': 'Открыть библиотеку',
  'popup.cantSave': 'Служебные и закреплённые вкладки не сохраняются',
  'popup.failed': 'Не получилось: {error}',
  'popup.nothing': 'Нечего сохранять: служебные и закреплённые вкладки не берутся',
  'popup.already': 'Эти вкладки уже стоят в этой книге',
  'popup.saved': 'Сохранено вкладок: {n}',
} as const;

export const en: Dict<typeof ru> = {
  'popup.title': 'Polki',
  'popup.back': 'Back',
  'popup.where': 'Where to shelve?',
  'popup.tabs': (n: number) => `${n} ${n === 1 ? 'tab' : 'tabs'}`,
  'popup.closeOne': 'Close the tab after saving',
  'popup.closeAll': 'Close the tabs after saving',
  'popup.saveOne': 'Save this tab',
  'popup.saveAll': 'Save all tabs in this window',
  'popup.open': 'Open the library',
  'popup.cantSave': 'System and pinned tabs are not saved',
  'popup.failed': 'Something went wrong: {error}',
  'popup.nothing': 'Nothing to save: system and pinned tabs are skipped',
  'popup.already': 'These tabs are already in this book',
  'popup.saved': 'Tabs saved: {n}',
};
