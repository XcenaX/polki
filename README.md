<div align="center">

<img src="public/icons/128.png" width="88" alt="">

# Полки

**Домашняя библиотека для вкладок Chrome.**<br>
Разделы — шкафы, группы вкладок — книги на полках, ссылки — оглавление.

[![License: MIT](https://img.shields.io/badge/license-MIT-c9a24c)](LICENSE)
![Chrome MV3](https://img.shields.io/badge/Chrome-Manifest%20V3-5c3b24)
![React 19](https://img.shields.io/badge/React-19-1f4275)

</div>

![Ночной зал: шкафы с книгами и стол с открытыми вкладками](docs/screenshot-night.png)

## Возможности

| | |
|---|---|
| 📚 **Шкафы и книги** | Разделы со значком и цветом, книги с переплётом, ссылки оглавлением. Все книги одного размера. |
| ✋ **Перетаскивание** | Двигается всё: шкафы, книги, ссылки внутри книги и между книгами. |
| 🗂️ **Стол** | Открытые вкладки лежат листками. Щелчок — и в окне с поиском выбираете книгу. Или перетащите листок прямо на полку. |
| 📌 **Кнопка на панели** | Сохранить вкладку или всё окно: нажали, нашли книгу поиском, Enter. Недавние книги — первыми. |
| 🔖 **Ленточка** | Выделяет важные книги прямо на полке. |
| ✨ **Умная раскладка** | Локальная модель (120 МБ, скачивается по кнопке) сама раскладывает вкладки по шкафам и книгам и подсказывает, куда положить новую вкладку: в книгу, в новую книгу или в новый шкаф. Вкладки никуда не отправляются. |
| 🛟 **Резервные копии** | Раз в день библиотека сохраняется файлом в «Загрузки/Polki» и перед каждым обновлением — вкладки не пропадут, даже если браузер сотрёт данные расширения. |
| 🗃️ **Архив** | Убранное хранится 30 дней, его можно вернуть. Книгу или ссылку можно просто перетащить на «Архив». Любое действие отменяется. |
| ⌨️ **Ctrl+K** | Быстрый переход к любой книге, ссылке, шкафу или действию. |
| 🧭 **Мини-гайд** | Встречает при первом запуске и предлагает закрепить вкладку «Полок». |
| 🌗 **Два зала** | Ночной (тёплая лампа, орех) и дневной (светлый дуб). |
| 📥 **Из OneTab** | Импорт текста из OneTab, скачивание и восстановление копии библиотеки. |

<table>
  <tr>
    <td width="72%"><img src="docs/screenshot-day.png" alt="Дневной зал"></td>
    <td><img src="docs/screenshot-popup.png" alt="Кнопка на панели: выбор книги с поиском"></td>
  </tr>
  <tr>
    <td align="center"><sub>Дневной зал</sub></td>
    <td align="center"><sub>Кнопка на панели Chrome</sub></td>
  </tr>
</table>

![Быстрый переход по Ctrl+K](docs/screenshot-palette.png)

## Установка

**[Установить из Chrome Web Store](https://chromewebstore.google.com/detail/ajofejgogffjcnjffcjkclhhipggjbok)** — обычная установка, обновления приходят сами.

Или соберите из исходников:

```sh
git clone https://github.com/XcenaX/polki.git
cd polki
npm ci
npm run build
```

Откройте `chrome://extensions`, включите **Режим разработчика**, нажмите **Загрузить распакованное расширение** и выберите папку `dist`.

**Обновление:** `git pull && npm run build`, затем **Обновить** у «Полок» на `chrome://extensions`.

> [!WARNING]
> Не удаляйте расширение ради переустановки: вместе с ним Chrome стирает сохранённые вкладки.
> Перед крупным обновлением нажмите в «Полках» **Скачать копию**.

## Приватность

Всё хранится только в вашем браузере (`chrome.storage.local`). Ни сети, ни аналитики, ни сторонних серверов. Подробно — в [политике конфиденциальности](PRIVACY.md).

## Разработка

React 19 · TypeScript · Vite · [dnd-kit](https://dndkit.com) · [Radix](https://www.radix-ui.com) · [cmdk](https://cmdk.paco.me) · [Lucide](https://lucide.dev) · [zustand](https://zustand.docs.pmnd.rs)

```sh
npm run watch        # пересборка dist/ на лету
npm run test:ui      # сценарии через настоящий Chrome во временном профиле
npm run screenshots  # скриншоты для README из демо-данных
```

```sh
npm run package       # zip для Chrome Web Store в release/ (без key и личных данных)
npm run store-assets  # скриншоты 1280×800 и промо-плитки в store/
```

Тексты для карточки магазина и ответы для вкладки «Конфиденциальность» — в [store/listing.md](store/listing.md).
Новая версия уходит в магазин командой `npm run release` — настройка в [docs/publishing.md](docs/publishing.md).

Положите свою копию библиотеки в `public/seed.json`, и она загрузится при первом запуске. Этот файл не попадает в git.

Хотите помочь — загляните в [CONTRIBUTING.md](CONTRIBUTING.md).

## English

Chrome extension that keeps saved tabs as a home library: sections are bookcases, tab groups are books, links are the table of contents.
Drag and drop everything, put open tabs on shelves through a searchable picker, keep deletions in the archive for 30 days, jump anywhere with Ctrl+K.
Data never leaves your browser. The UI is in Russian for now — translations welcome.

## Лицензия

[MIT](LICENSE)
