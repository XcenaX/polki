// Окна: книга, шкаф, ссылка, импорт, удаление шкафа, резервные копии, умная раскладка.
import { plural, type Dict } from './index';

const books = (n: number) => `${n} ${plural(n, ['книга', 'книги', 'книг'], ['book', 'books'])}`;
const links = (n: number) => `${n} ${plural(n, ['ссылка', 'ссылки', 'ссылок'], ['link', 'links'])}`;
const sections = (n: number) => `${n} ${plural(n, ['шкаф', 'шкафа', 'шкафов'], ['bookcase', 'bookcases'])}`;

export const ru = {
  // Общие кнопки окон
  'dlg.cancel': 'Отмена',
  'dlg.done': 'Готово',
  'dlg.delete': 'Удалить',
  'dlg.name': 'Название',
  'dlg.untitled': 'Без названия',

  // Книга
  'dlg.book.title': 'Книга',
  'dlg.book.new': 'Новая книга',
  'dlg.book.namePh': 'можно оставить пустым — назову по сайтам',
  'dlg.book.cover': 'Переплёт',
  'dlg.book.coverColor': 'Цвет переплёта',
  'dlg.book.section': 'Шкаф',
  'dlg.book.note': 'Заметка на форзаце',
  'dlg.book.notePh': 'например: вернуться после созвона',
  'dlg.book.archive': 'Убрать в архив',

  // Шкаф
  'dlg.section.title': 'Шкаф',
  'dlg.section.new': 'Новый шкаф',
  'dlg.section.namePreview': 'Название шкафа',
  'dlg.section.namePh': 'например: Спортик',
  'dlg.section.icon': 'Значок',
  'dlg.section.color': 'Цвет ярлыка',
  'dlg.section.delete': 'Удалить шкаф',

  // Ссылка (глава)
  'dlg.link.title': 'Глава',
  'dlg.link.url': 'Адрес',
  'dlg.link.badUrl': 'Такой адрес открыть нельзя',
  'dlg.link.note': 'Заметка на полях',
  'dlg.link.notePh': 'например: ждём ответ по тикету',

  // Удаление шкафа
  'dlg.delSection.title': 'Удалить шкаф «{name}»?',
  'dlg.delSection.text': (n: number) => `Шкаф и ${books(n)} в нём уйдут в архив. Вернуть можно в течение 30 дней.`,
  'dlg.delSection.empty': 'Шкаф пустой.',

  // Импорт
  'dlg.import.title': 'Импорт',
  'dlg.import.onetab': 'Текст из OneTab («Импорт и экспорт»)',
  'dlg.import.ph': 'https://… | Название',
  'dlg.import.or': 'или',
  'dlg.import.file': 'Восстановить из файла копии',
  'dlg.import.fileHint': 'Перетащите файл сюда или нажмите, чтобы выбрать · .json или .txt',
  'dlg.import.add': 'Добавить',

  // Резервные копии
  'backup.noPermission': 'Без разрешения сохранять файлы копии делать нельзя',
  'backup.saved': 'Копия сохранена: {name}',
  'backup.failed': 'Копию сделать не удалось: {error}',
  'backup.noAnswer': 'нет ответа',
  'backup.nudge':
    'Включите резервные копии: раз в день библиотека будет сохраняться файлом в «Загрузки/{folder}». Так её не потерять, даже если браузер сотрёт данные расширения.',
  'backup.enable': 'Включить',
  'backup.later': 'Не сейчас',
  'backup.title': 'Резервные копии',
  'backup.lastFailed': 'Последняя попытка не удалась: {error}',
  'backup.last': 'Последняя копия: {ago}, {time}',
  'backup.none': 'Копий ещё не было',
  'backup.about':
    'Копия всей библиотеки сохраняется файлом в папку «Загрузки/{folder}». Браузер может стереть данные расширения при сбое или обновлении — файл на диске это переживёт. Перед каждым обновлением «Полок» копия делается автоматически.',
  'backup.grant': 'Включить автоматические копии',
  'backup.auto': 'Делать копию автоматически',
  'backup.every': 'Как часто',
  'backup.daily': 'раз в день',
  'backup.weekly': 'раз в неделю',
  'backup.keep': 'Хранить копий',
  'backup.keepLast': 'последние {n}',
  'backup.now': 'Сделать копию сейчас',
  'backup.show': 'Показать в папке',
  'backup.restore': 'Восстановить из копии…',

  // Окна умной раскладки
  'aipanel.title': 'Умная раскладка',
  'aipanel.about':
    'Небольшая модель понимает, о чём каждая вкладка, и раскладывает их по шкафам и книгам. Она работает прямо в браузере: вкладки никуда не отправляются. Модель скачивается один раз и дальше работает без интернета.',
  'aipanel.downloading': 'Скачиваю модель… {p}%',
  'aipanel.ready': 'Модель скачана и готова ({size} МБ).',
  'aipanel.sortInbox': 'Разложить «Неразобранное»',
  'aipanel.suggest': 'Подсказывать книгу, когда сохраняете вкладку',
  'aipanel.delete': 'Удалить модель ({size} МБ)',
  'aipanel.error': 'Не получилось: {error}',
  'aipanel.download': 'Скачать модель ({size} МБ)',
  'aipanel.planTitle': 'Предложенная раскладка',
  'aipanel.planSummary': (total: number, shelves: number, fresh: number) =>
    `${links(total)} → ${sections(shelves)}${fresh ? `, из них новых: ${fresh}` : ''}. Поправьте названия, снимите галочку с лишнего — и нажмите «Разложить». Потом всё можно перетащить или отменить.`,
  'aipanel.takeShelf': 'Взять шкаф {name}',
  'aipanel.shelfName': 'Название шкафа',
  'aipanel.exists': 'есть',
  'aipanel.new': 'новый',
  'aipanel.takeBook': 'Взять книгу',
  'aipanel.collapse': 'Свернуть',
  'aipanel.showLinks': 'Показать ссылки',
  'aipanel.intoBook': 'в книгу «{name}»',
  'aipanel.bookName': 'Название книги',
  'aipanel.rest': (n: number, tabs: boolean) =>
    `Для ${links(n)} уверенного места не нашлось — ${tabs ? 'они лягут' : 'останутся'} в «Неразобранном».`,
  'aipanel.sort': 'Разложить',

  // Сообщения умной раскладки
  'ai.downloadFailed': 'Не удалось скачать модель. Проверьте интернет и попробуйте ещё раз',
  'ai.deleted': 'Модель ИИ удалена, освобождено {size} МБ',
  'ai.sorting': 'Раскладываю…',
  'ai.reading': 'Читаю вкладки: {done} из {total}',
  'ai.inboxEmpty': 'В «Неразобранном» пусто — раскладывать нечего',
  'ai.noTabs': 'Открытых вкладок для переноса нет',
  'ai.imported': 'В «Неразобранное» перенесено вкладок: {n}',
  'ai.applied': 'Разложено ссылок: {moved}, шкафов: {count}',
} as const;

export const en: Dict<typeof ru> = {
  'dlg.cancel': 'Cancel',
  'dlg.done': 'Done',
  'dlg.delete': 'Delete',
  'dlg.name': 'Name',
  'dlg.untitled': 'Untitled',

  'dlg.book.title': 'Book',
  'dlg.book.new': 'New book',
  'dlg.book.namePh': 'can stay empty, I’ll name it after the sites',
  'dlg.book.cover': 'Cover',
  'dlg.book.coverColor': 'Cover color',
  'dlg.book.section': 'Bookcase',
  'dlg.book.note': 'Note inside the cover',
  'dlg.book.notePh': 'e.g. come back after the call',
  'dlg.book.archive': 'Move to Archive',

  'dlg.section.title': 'Bookcase',
  'dlg.section.new': 'New bookcase',
  'dlg.section.namePreview': 'Bookcase name',
  'dlg.section.namePh': 'e.g. Work',
  'dlg.section.icon': 'Icon',
  'dlg.section.color': 'Label color',
  'dlg.section.delete': 'Delete bookcase',

  'dlg.link.title': 'Link',
  'dlg.link.url': 'Address',
  'dlg.link.badUrl': 'This address can’t be opened',
  'dlg.link.note': 'Margin note',
  'dlg.link.notePh': 'e.g. waiting for a reply on the ticket',

  'dlg.delSection.title': 'Delete bookcase “{name}”?',
  'dlg.delSection.text': (n: number) => `The bookcase and ${books(n)} in it will go to the Archive. You can bring them back within 30 days.`,
  'dlg.delSection.empty': 'The bookcase is empty.',

  'dlg.import.title': 'Import',
  'dlg.import.onetab': 'Text from OneTab (“Import / Export”)',
  'dlg.import.ph': 'https://… | Title',
  'dlg.import.or': 'or',
  'dlg.import.file': 'Restore from a backup file',
  'dlg.import.fileHint': 'Drop a file here or click to choose · .json or .txt',
  'dlg.import.add': 'Add',

  'backup.noPermission': 'Backups need permission to save files',
  'backup.saved': 'Backup saved: {name}',
  'backup.failed': 'Couldn’t make a backup: {error}',
  'backup.noAnswer': 'no response',
  'backup.nudge':
    'Turn on backups: once a day your library is saved as a file to “Downloads/{folder}”. That way you won’t lose it, even if the browser wipes extension data.',
  'backup.enable': 'Turn on',
  'backup.later': 'Not now',
  'backup.title': 'Backups',
  'backup.lastFailed': 'Last attempt failed: {error}',
  'backup.last': 'Last backup: {ago}, {time}',
  'backup.none': 'No backups yet',
  'backup.about':
    'A copy of your whole library is saved as a file to “Downloads/{folder}”. The browser can wipe extension data after a crash or an update, but a file on disk survives that. A backup is also made automatically before every Polki update.',
  'backup.grant': 'Turn on automatic backups',
  'backup.auto': 'Back up automatically',
  'backup.every': 'How often',
  'backup.daily': 'once a day',
  'backup.weekly': 'once a week',
  'backup.keep': 'Keep',
  'backup.keepLast': 'last {n}',
  'backup.now': 'Back up now',
  'backup.show': 'Show in folder',
  'backup.restore': 'Restore from backup…',

  'aipanel.title': 'Smart sort',
  'aipanel.about':
    'A small model figures out what each tab is about and sorts them into bookcases and books. It runs right in your browser: your tabs go nowhere. The model downloads once and then works offline.',
  'aipanel.downloading': 'Downloading the model… {p}%',
  'aipanel.ready': 'The model is downloaded and ready ({size} MB).',
  'aipanel.sortInbox': 'Sort “Unsorted”',
  'aipanel.suggest': 'Suggest a book when you save a tab',
  'aipanel.delete': 'Delete the model ({size} MB)',
  'aipanel.error': 'Didn’t work: {error}',
  'aipanel.download': 'Download the model ({size} MB)',
  'aipanel.planTitle': 'Suggested layout',
  'aipanel.planSummary': (total: number, shelves: number, fresh: number) =>
    `${links(total)} → ${sections(shelves)}${fresh ? `, ${fresh} of them new` : ''}. Fix the names, uncheck what you don’t need and press “Sort”. You can drag things around or undo it all later.`,
  'aipanel.takeShelf': 'Include bookcase {name}',
  'aipanel.shelfName': 'Bookcase name',
  'aipanel.exists': 'existing',
  'aipanel.new': 'new',
  'aipanel.takeBook': 'Include book',
  'aipanel.collapse': 'Collapse',
  'aipanel.showLinks': 'Show links',
  'aipanel.intoBook': 'into book “{name}”',
  'aipanel.bookName': 'Book name',
  'aipanel.rest': (n: number, tabs: boolean) =>
    `No confident spot for ${links(n)}, ${n === 1 ? 'it' : 'they'} ${tabs ? 'will go to' : 'will stay in'} “Unsorted”.`,
  'aipanel.sort': 'Sort',

  'ai.downloadFailed': 'Couldn’t download the model. Check your connection and try again',
  'ai.deleted': 'AI model deleted, {size} MB freed',
  'ai.sorting': 'Sorting…',
  'ai.reading': 'Reading tabs: {done} of {total}',
  'ai.inboxEmpty': 'Unsorted is empty, nothing to sort',
  'ai.noTabs': 'No open tabs to move',
  'ai.imported': 'Tabs moved to Unsorted: {n}',
  'ai.applied': 'Links sorted: {moved}, bookcases: {count}',
};
