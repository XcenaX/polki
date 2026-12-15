// Темы, на которые ИИ раскладывает вкладки, когда подходящего шкафа ещё нет.
// examples — фразы, по которым модель понимает тему; hosts — сайты, которые точно про неё.
export interface Category {
  key: string;
  name: string;
  icon: string;
  color: string;
  examples: string[];
  hosts: string[];
}

export const CATEGORIES: Category[] = [
  {
    key: 'dev',
    name: 'Разработка',
    icon: '💻',
    color: '#5b8def',
    examples: ['GitHub репозиторий', 'вопрос на Stack Overflow про JavaScript', 'документация API', 'статья про программирование на Хабре', 'npm пакет'],
    hosts: ['github.com', 'gitlab.com', 'stackoverflow.com', 'developer.mozilla.org', 'habr.com', 'npmjs.com', 'pypi.org', 'docs.docker.com', 'tproger.ru', 'css-tricks.com', 'dev.to', 'medium.com'],
  },
  {
    key: 'work',
    name: 'Работа',
    icon: '💼',
    color: '#3f6fb5',
    examples: ['Google Таблицы отчёт', 'задача в Jira', 'заметки встречи в Notion', 'макет в Figma', 'договор документ', 'входящие почта', 'календарь встреч', 'дашборд продаж'],
    hosts: ['docs.google.com', 'drive.google.com', 'notion.so', 'atlassian.net', 'figma.com', 'mail.google.com', 'calendar.google.com', 'lookerstudio.google.com', 'trello.com', 'slack.com', 'miro.com', 'bitrix24.ru', 'bitrix24.kz'],
  },
  {
    key: 'learning',
    name: 'Учёба',
    icon: '🎓',
    color: '#9b72e8',
    examples: ['онлайн курс', 'лекция по математике', 'урок английского языка', 'статья в Википедии', 'подготовка к экзамену'],
    hosts: ['coursera.org', 'stepik.org', 'khanacademy.org', 'duolingo.com', 'udemy.com', 'wikipedia.org', 'karpov.courses', 'skyeng.ru', 'puzzle-english.com', 'edx.org'],
  },
  {
    key: 'shopping',
    name: 'Покупки',
    icon: '🛍️',
    color: '#e0659c',
    examples: ['купить наушники', 'товар в корзине', 'кроссовки на маркетплейсе', 'сравнение ноутбуков', 'подарки на Новый год'],
    hosts: ['ozon.ru', 'ozon.kz', 'wildberries.ru', 'wildberries.kz', 'kaspi.kz/shop', 'aliexpress.ru', 'aliexpress.com', 'lamoda.ru', 'dns-shop.ru', 'amazon.com', 'market.yandex.ru', 'avito.ru', 'olx.kz'],
  },
  {
    key: 'travel',
    name: 'Путешествия',
    icon: '✈️',
    color: '#2fb0bd',
    examples: ['авиабилеты', 'отель в городе', 'что посмотреть за 3 дня', 'виза для поездки', 'билеты на поезд'],
    hosts: ['aviasales.kz', 'aviasales.ru', 'booking.com', 'airbnb.ru', 'airbnb.com', 'tripadvisor.ru', 'tripadvisor.com', 'tripster.ru', 'google.com/maps', 'railways.kz', 'skyscanner.net'],
  },
  {
    key: 'food',
    name: 'Кухня',
    icon: '🍳',
    color: '#e0a030',
    examples: ['рецепт с фото', 'как приготовить блюдо', 'меню на неделю'],
    hosts: ['povarenok.ru', 'eda.ru', 'russianfood.com', 'menunedeli.ru', 'allrecipes.com'],
  },
  {
    key: 'fun',
    name: 'Досуг',
    icon: '🎮',
    color: '#e8706a',
    examples: ['фильм смотреть онлайн', 'сериал', 'музыка плейлист', 'компьютерная игра', 'стрим'],
    hosts: ['kinopoisk.ru', 'store.steampowered.com', 'twitch.tv', 'music.yandex.ru', 'netflix.com', 'film.ru', 'spotify.com', 'ivi.ru', 'shikimori.one'],
  },
  {
    key: 'finance',
    name: 'Финансы',
    icon: '💰',
    color: '#3fae7a',
    examples: ['налоговый вычет', 'вклад в банке', 'инвестиции', 'курс валют', 'ипотека', 'бюджет расходов'],
    hosts: ['journal.tinkoff.ru', 'nationalbank.kz', 'otbasybank.kz', 'finance.kz'],
  },
  {
    key: 'health',
    name: 'Здоровье',
    icon: '🏃',
    color: '#97a43a',
    examples: ['программа тренировок', 'правильное питание', 'запись к врачу', 'здоровый сон'],
    hosts: [],
  },
  {
    key: 'home',
    name: 'Дом',
    icon: '🏠',
    color: '#c08457',
    examples: ['мебель для дома', 'ремонт квартиры', 'интерьер кухни', 'комнатные растения'],
    hosts: ['ikea.com', 'forumhouse.ru', 'pinterest.com', 'ivd.ru', 'leroymerlin.ru'],
  },
  {
    key: 'news',
    name: 'Новости',
    icon: '📰',
    color: '#8f96a3',
    examples: ['новости дня', 'статья в газете', 'последние события'],
    hosts: ['tengrinews.kz', 'rbc.ru', 'bbc.com', 'lenta.ru', 'kommersant.ru', 'vc.ru', 'informburo.kz'],
  },
];

export function hostMatches(url: string, hosts: string[]) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    const full = host + u.pathname;
    return hosts.some((h) => (h.includes('/') ? full.startsWith(h) : host === h || host.endsWith('.' + h)));
  } catch {
    return false;
  }
}
