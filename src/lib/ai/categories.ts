// Темы, на которые ИИ раскладывает вкладки, когда подходящего шкафа ещё нет.
// examples — фразы, по которым модель понимает тему; hosts — сайты, которые точно про неё.
// label — название темы для модели (по-русски, модель многоязычная и векторы тем уже подобраны под него);
// name — название шкафа в библиотеке на языке интерфейса.
import { t } from '../i18n';

export interface Category {
  key: string;
  label: string;
  readonly name: string;
  icon: string;
  color: string;
  examples: string[];
  hosts: string[];
}

export const CATEGORIES: Category[] = [
  {
    key: 'dev',
    label: 'Разработка',
    get name() {
      return t('aicat.dev');
    },
    icon: '💻',
    color: '#5b8def',
    examples: ['GitHub репозиторий', 'вопрос на Stack Overflow про JavaScript', 'документация API', 'статья про программирование на Хабре', 'npm пакет'],
    hosts: ['github.com', 'gitlab.com', 'stackoverflow.com', 'developer.mozilla.org', 'habr.com', 'npmjs.com', 'pypi.org', 'docs.docker.com', 'tproger.ru', 'css-tricks.com', 'dev.to', 'medium.com'],
  },
  {
    key: 'work',
    label: 'Работа',
    get name() {
      return t('aicat.work');
    },
    icon: '💼',
    color: '#3f6fb5',
    examples: ['Google Таблицы отчёт', 'задача в Jira', 'заметки встречи в Notion', 'макет в Figma', 'договор документ', 'входящие почта', 'календарь встреч', 'дашборд продаж'],
    hosts: ['docs.google.com', 'drive.google.com', 'notion.so', 'atlassian.net', 'figma.com', 'mail.google.com', 'calendar.google.com', 'lookerstudio.google.com', 'trello.com', 'slack.com', 'miro.com', 'bitrix24.ru', 'bitrix24.kz'],
  },
  {
    key: 'learning',
    label: 'Учёба',
    get name() {
      return t('aicat.learning');
    },
    icon: '🎓',
    color: '#9b72e8',
    examples: ['онлайн курс', 'лекция по математике', 'урок английского языка', 'статья в Википедии', 'подготовка к экзамену'],
    hosts: ['coursera.org', 'stepik.org', 'khanacademy.org', 'duolingo.com', 'udemy.com', 'wikipedia.org', 'karpov.courses', 'skyeng.ru', 'puzzle-english.com', 'edx.org'],
  },
  {
    key: 'shopping',
    label: 'Покупки',
    get name() {
      return t('aicat.shopping');
    },
    icon: '🛍️',
    color: '#e0659c',
    examples: ['купить наушники', 'товар в корзине', 'кроссовки на маркетплейсе', 'сравнение ноутбуков', 'подарки на Новый год'],
    hosts: ['ozon.ru', 'ozon.kz', 'wildberries.ru', 'wildberries.kz', 'kaspi.kz/shop', 'aliexpress.ru', 'aliexpress.com', 'lamoda.ru', 'dns-shop.ru', 'amazon.com', 'market.yandex.ru', 'avito.ru', 'olx.kz'],
  },
  {
    key: 'travel',
    label: 'Путешествия',
    get name() {
      return t('aicat.travel');
    },
    icon: '✈️',
    color: '#2fb0bd',
    examples: ['авиабилеты', 'отель в городе', 'что посмотреть за 3 дня', 'виза для поездки', 'билеты на поезд'],
    hosts: ['aviasales.kz', 'aviasales.ru', 'booking.com', 'airbnb.ru', 'airbnb.com', 'tripadvisor.ru', 'tripadvisor.com', 'tripster.ru', 'google.com/maps', 'railways.kz', 'skyscanner.net'],
  },
  {
    key: 'food',
    label: 'Кухня',
    get name() {
      return t('aicat.food');
    },
    icon: '🍳',
    color: '#e0a030',
    examples: ['рецепт с фото', 'как приготовить блюдо', 'меню на неделю'],
    hosts: ['povarenok.ru', 'eda.ru', 'russianfood.com', 'menunedeli.ru', 'allrecipes.com'],
  },
  {
    key: 'fun',
    label: 'Досуг',
    get name() {
      return t('aicat.fun');
    },
    icon: '🎮',
    color: '#e8706a',
    examples: ['фильм смотреть онлайн', 'сериал', 'музыка плейлист', 'компьютерная игра', 'стрим'],
    hosts: ['kinopoisk.ru', 'store.steampowered.com', 'twitch.tv', 'music.yandex.ru', 'netflix.com', 'film.ru', 'spotify.com', 'ivi.ru', 'shikimori.one'],
  },
  {
    key: 'finance',
    label: 'Финансы',
    get name() {
      return t('aicat.finance');
    },
    icon: '💰',
    color: '#3fae7a',
    examples: ['налоговый вычет', 'вклад в банке', 'инвестиции', 'курс валют', 'ипотека', 'бюджет расходов'],
    hosts: ['journal.tinkoff.ru', 'nationalbank.kz', 'otbasybank.kz', 'finance.kz'],
  },
  {
    key: 'health',
    label: 'Здоровье',
    get name() {
      return t('aicat.health');
    },
    icon: '🏃',
    color: '#97a43a',
    examples: ['программа тренировок', 'правильное питание', 'запись к врачу', 'здоровый сон'],
    hosts: [],
  },
  {
    key: 'home',
    label: 'Дом',
    get name() {
      return t('aicat.home');
    },
    icon: '🏠',
    color: '#c08457',
    examples: ['мебель для дома', 'ремонт квартиры', 'интерьер кухни', 'комнатные растения'],
    hosts: ['ikea.com', 'forumhouse.ru', 'pinterest.com', 'ivd.ru', 'leroymerlin.ru'],
  },
  {
    key: 'news',
    label: 'Новости',
    get name() {
      return t('aicat.news');
    },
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
