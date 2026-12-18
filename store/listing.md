# Карточка в Chrome Web Store

Всё, что нужно вставить в [Developer Dashboard](https://chrome.google.com/webstore/devconsole).
Пакет собирается командой `npm run package` → `release/polki-<версия>.zip`,
картинки — `npm run store-assets` → эта папка.

## Пакет

Загрузить `release/polki-2.0.0.zip`. В нём нет поля `key` и личного `seed.json` — это проверяет `scripts/package.mjs`.

## Описание магазина (Store listing)

**Название:** Полки — менеджер вкладок (берётся из пакета)

**Краткое описание** (до 132 символов, совпадает с `manifest.json`):

> Менеджер вкладок: сохраняйте вкладки в шкафы и книги, ищите и перетаскивайте. Замена OneTab без аккаунта, с резервными копиями.

**Подробное описание:**

```
Полки — менеджер вкладок и удобная замена OneTab: сохраняйте открытые вкладки в группы и разделы, находите их поиском и возвращайтесь к ним в один щелчок. Сохранённые вкладки живут как домашняя библиотека: разделы — шкафы, группы вкладок — книги на полках, ссылки — оглавление.

• Сохранить вкладку в два клика: значок на панели → найдите книгу поиском → Enter. Можно сохранить и всё окно сразу.
• Стол: все открытые вкладки рядом с библиотекой. Щёлкните по вкладке и выберите книгу или перетащите её на полку.
• Перетаскивание всего: книги между полками, ссылки между книгами, шкафы целиком.
• Быстрый переход по Ctrl+K: к любой книге, ссылке или действию. Поиск по названиям, адресам и заметкам — клавиша /.
• Заметки к книгам и ссылкам, цветные переплёты, ленточка-закладка для важных книг.
• Умная раскладка: небольшая модель ИИ работает прямо в браузере, сама раскладывает вкладки по шкафам и книгам и подсказывает, куда положить новую. Скачивается по кнопке, вкладки никуда не отправляются.
• Резервные копии: раз в день библиотека сохраняется файлом на диск — даже если браузер сотрёт данные расширения, вкладки не пропадут. Копия делается и перед каждым обновлением.
• Архив: убранное хранится 30 дней, его можно вернуть. Любое действие можно отменить.
• Ночной и дневной залы оформления.
• Импорт из OneTab и копия библиотеки в файл.
• Мини-гайд при первом запуске.

Приватность: всё хранится только у вас в браузере. Расширение ничего никуда не отправляет — ни аналитики, ни рекламы, ни трекеров.

Открытый исходный код: https://github.com/XcenaX/polki
```

**Категория:** Работа (Productivity) → Инструменты (Tools)

**Язык:** русский

**Значок:** `public/icons/128.png` (уже в пакете)

**Скриншоты** (1280×800, по порядку):

1. `screenshot-1-library.png` — библиотека в ночном зале
2. `screenshot-2-desk.png` — стол и окно «Куда поставить?»
3. `screenshot-5-popup.png` — кнопка на панели Chrome
4. `screenshot-3-day.png` — дневной зал
5. `screenshot-4-search.png` — быстрый переход по Ctrl+K

**Маленькая промо-плитка** (440×280): `promo-small.png`

**Большая промо-плитка** (1400×560): `promo-marquee.png`

**Сайт:** https://github.com/XcenaX/polki
**Поддержка:** https://github.com/XcenaX/polki/issues

## Конфиденциальность (Privacy practices)

**Единственное назначение (Single purpose):**

> Сохранять открытые вкладки и упорядочивать их в локальной библиотеке: по разделам (шкафам) и группам (книгам), с поиском и перетаскиванием.

**Обоснование разрешений:**

- `tabs`: Чтобы показать список открытых вкладок на «Столе» и в окне сохранения, сохранить выбранные вкладки (адрес и заголовок) в библиотеку, открыть сохранённые ссылки и при желании закрыть сохранённые вкладки.
- `storage`: Чтобы хранить библиотеку и настройки локально в браузере пользователя (chrome.storage.local).
- `unlimitedStorage`: Чтобы большие библиотеки (десятки тысяч сохранённых вкладок, например после переноса из OneTab) помещались в локальное хранилище: обычный лимит chrome.storage.local — 10 МБ. Данные по-прежнему хранятся только в браузере пользователя.
- `alarms`: Чтобы раз в час проверять, не пора ли сделать резервную копию библиотеки по выбранному пользователем расписанию.
- `downloads` (необязательное, запрашивается кнопкой «Включить автоматические копии»): Чтобы сохранять резервную копию библиотеки файлом в папку «Загрузки/Polki» на компьютере пользователя и удалять старые копии сверх выбранного числа. Файлы никуда не отправляются.
- `favicon`: Чтобы показывать значки сайтов рядом с сохранёнными ссылками, используя кэш значков самого Chrome без запросов в сеть.

**Удалённый код (Remote code):** Нет, весь код находится в пакете (включая движок ONNX для ИИ). По кнопке «Скачать модель» скачиваются только файлы весов модели с huggingface.co — это данные, а не исполняемый код.

**Использование данных (Data usage):** Ни один тип данных не отмечать — расширение не собирает и не передаёт данные пользователей.
Поставить все три подтверждения:
- не продаю и не передаю данные третьим лицам вне разрешённых случаев;
- не использую и не передаю данные для целей, не связанных с основной функцией;
- не использую данные для оценки кредитоспособности или кредитования.

**Политика конфиденциальности (URL):** https://github.com/XcenaX/polki/blob/main/PRIVACY.md

## Распространение (Distribution)

- **Видимость:** для первого раза — «Unlisted» (по ссылке), потом можно сделать «Public».
- **Регионы:** все.
- **Цена:** бесплатно.

## Обновления

Автоматически: `npm run release` — подробности и однократная настройка в [docs/publishing.md](../docs/publishing.md). Вручную:

1. Поднять `version` в `public/manifest.json` (и в `package.json`).
2. `npm run package`.
3. В карточке → «Package» → «Upload new package» → отправить на проверку.

## English listing (Store listing → язык English)

Пакет с версии 2.3.0 содержит `_locales/ru` и `_locales/en`, поэтому в кабинете вверху карточки появляется выбор языка.
Название и краткое описание магазин берёт из `_locales/<язык>/messages.json`. Подробное описание и скриншоты для каждого языка вставляются вручную (API их не меняет).

**Name:** Polki — Tab Manager (из пакета)

**Summary** (из пакета):

> Tab manager: save tabs into bookcases and books, search and drag them around. A OneTab alternative, no account, with backups.

**Detailed description:**

```
Polki is a tab manager and a friendly OneTab alternative: save your open tabs into groups and sections, find them with search and get back to them in one click. Saved tabs live like a home library: sections are bookcases, tab groups are books on the shelves, and links are the table of contents.

• Save a tab in two clicks: toolbar icon → find a book by search → Enter. Or save the whole window at once.
• The Desk: all your open tabs right next to the library. Click a tab and pick a book, or drag it onto a shelf.
• Drag everything: books between shelves, links between books, whole bookcases.
• Quick jump with Ctrl+K: to any book, link or action. Search titles, addresses and notes with the / key.
• Notes on books and links, colored covers, a ribbon bookmark for important books.
• Smart sort: a small AI model runs right in your browser, sorts tabs into bookcases and books and suggests where to put a new one. Downloaded on demand, your tabs never leave your computer.
• Backups: once a day the library is saved as a file on disk, so your tabs survive even if the browser wipes extension data. A copy is also made before every update.
• Archive: removed items are kept for 30 days and can be restored. Any action can be undone.
• Night and day halls (dark and light themes).
• Import from OneTab and export the library to a file.
• Russian and English interface, a short guide on first run.

Privacy: everything stays in your browser. The extension sends nothing anywhere: no analytics, no ads, no trackers.

Open source: https://github.com/XcenaX/polki
```

В русское подробное описание добавить пункт: «• Интерфейс на русском и английском.»

**Screenshots:** пока общие (русский интерфейс). Английские можно снять `node tests/i18n-shots.mjs dist` (папка `reports/i18n`), но для карточки нужен английский демо-набор вкладок.
