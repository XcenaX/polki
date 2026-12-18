import type { Dict } from './index';

export const ru = {
  // Модель библиотеки
  'lib.inbox': 'Неразобранное',
  'lib.untitled': 'Без названия',
  'lib.emptyBook': 'Пустая книга',
  'lib.files': 'Файлы',
  'lib.file': 'файл',
  'lib.andMore': ' и ещё {n}',
  'lib.notBackup': 'Это не копия «Полок»',

  // Цвета ярлыков шкафов
  'lib.color.azure': 'Лазурь',
  'lib.color.malachite': 'Малахит',
  'lib.color.amber': 'Янтарь',
  'lib.color.amethyst': 'Аметист',
  'lib.color.coral': 'Коралл',
  'lib.color.turquoise': 'Бирюза',
  'lib.color.rose': 'Роза',
  'lib.color.olive': 'Олива',
  'lib.color.ash': 'Пепел',
  // Цвета переплётов
  'lib.color.burgundy': 'Бордо',
  'lib.color.sapphire': 'Сапфир',
  'lib.color.emerald': 'Изумруд',
  'lib.color.ochre': 'Охра',
  'lib.color.plum': 'Слива',
  'lib.color.teal': 'Морская волна',
  'lib.color.graphite': 'Графит',
  'lib.color.terracotta': 'Терракота',
  'lib.color.moss': 'Оливка',
  'lib.color.indigo': 'Индиго',

  // Резервные копии в файл
  'backupfile.noPermission': 'Нет разрешения на сохранение файлов',
  'backupfile.noLibrary': 'Библиотека ещё не создана',
  'backupfile.downloadError': 'ошибка загрузки: {error}',
  'backupfile.notSaved': 'файл не сохранился',

  // Темы ИИ-раскладки: так называются новые шкафы
  'aicat.dev': 'Разработка',
  'aicat.work': 'Работа',
  'aicat.learning': 'Учёба',
  'aicat.shopping': 'Покупки',
  'aicat.travel': 'Путешествия',
  'aicat.food': 'Кухня',
  'aicat.fun': 'Досуг',
  'aicat.finance': 'Финансы',
  'aicat.health': 'Здоровье',
  'aicat.home': 'Дом',
  'aicat.news': 'Новости',

  // Модель ИИ
  'aiplan.modelSmall': 'Обычная',
  'aiplan.modelSmallNote': 'Быстрая, подходит почти всем',
} as const;

export const en: Dict<typeof ru> = {
  'lib.inbox': 'Unsorted',
  'lib.untitled': 'Untitled',
  'lib.emptyBook': 'Empty book',
  'lib.files': 'Files',
  'lib.file': 'file',
  'lib.andMore': ' and {n} more',
  'lib.notBackup': 'This is not a Polki backup',

  'lib.color.azure': 'Azure',
  'lib.color.malachite': 'Malachite',
  'lib.color.amber': 'Amber',
  'lib.color.amethyst': 'Amethyst',
  'lib.color.coral': 'Coral',
  'lib.color.turquoise': 'Turquoise',
  'lib.color.rose': 'Rose',
  'lib.color.olive': 'Olive',
  'lib.color.ash': 'Ash',
  'lib.color.burgundy': 'Burgundy',
  'lib.color.sapphire': 'Sapphire',
  'lib.color.emerald': 'Emerald',
  'lib.color.ochre': 'Ochre',
  'lib.color.plum': 'Plum',
  'lib.color.teal': 'Teal',
  'lib.color.graphite': 'Graphite',
  'lib.color.terracotta': 'Terracotta',
  'lib.color.moss': 'Moss',
  'lib.color.indigo': 'Indigo',

  'backupfile.noPermission': 'No permission to save files',
  'backupfile.noLibrary': 'The library has not been created yet',
  'backupfile.downloadError': 'download error: {error}',
  'backupfile.notSaved': 'the file was not saved',

  'aicat.dev': 'Development',
  'aicat.work': 'Work',
  'aicat.learning': 'Learning',
  'aicat.shopping': 'Shopping',
  'aicat.travel': 'Travel',
  'aicat.food': 'Cooking',
  'aicat.fun': 'Leisure',
  'aicat.finance': 'Finance',
  'aicat.health': 'Health',
  'aicat.home': 'Home',
  'aicat.news': 'News',

  'aiplan.modelSmall': 'Standard',
  'aiplan.modelSmallNote': 'Fast, works for almost everyone',
};
