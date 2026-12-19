import type { Dict } from './index';

// Окно «Что нового» после обновления. Пункты версии — ключи 'news.<major.minor>.<n>'.
export const ru = {
  'news.title': 'Что нового в «Полках» {version}',
  'news.ok': 'Понятно',
  'news.openLang': 'Выбрать язык',
  'news.2.3.1': 'Интерфейс теперь на русском и английском. Язык меняется в настройках, в карточке «Язык».',
  'news.2.3.2': 'Кнопка ленточки на книге называется проще: «В закладки».',
} as const;

export const en: Dict<typeof ru> = {
  'news.title': 'What’s new in Polki {version}',
  'news.ok': 'Got it',
  'news.openLang': 'Choose language',
  'news.2.3.1': 'The interface is now in Russian and English. Change the language in Settings, on the “Language” card.',
  'news.2.3.2': 'The ribbon button on a book is now simply called “Bookmark”.',
};
