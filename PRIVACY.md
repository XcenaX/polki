# Политика конфиденциальности «Полок»

_Действует с 15 декабря 2026 года._

«Полки» — расширение для Chrome, которое хранит сохранённые вами вкладки в виде библиотеки.

## Какие данные обрабатываются

- **Адреса и заголовки вкладок**, которые вы сами сохраняете, ваши названия шкафов и книг, заметки.
- **Список открытых вкладок** (адрес и заголовок) — только чтобы показать его на «Столе» и в окне сохранения. Этот список нигде не хранится.
- **Настройки:** тема оформления, недавние книги, показан ли гайд.

## Где они хранятся

Только у вас в браузере, в локальном хранилище расширения (`chrome.storage.local`).
Расширение **не отправляет никаких данных** на серверы — ни разработчику, ни третьим лицам.
В нём нет аналитики, рекламы, трекеров и подгрузки кода из интернета.
Значки сайтов берутся из кэша самого Chrome.

## Умная раскладка (ИИ)

Функция необязательная и включается только кнопкой «Скачать модель». Тогда расширение один раз скачивает
с [huggingface.co](https://huggingface.co/Xenova/multilingual-e5-small) файлы открытой модели
(multilingual-e5-small, около 120 МБ) и хранит их в кэше браузера. Это единственный сетевой запрос расширения,
и в нём не передаются ваши вкладки — только скачиваются файлы модели. Сама модель работает у вас в браузере:
заголовки и адреса вкладок она обрабатывает на месте, ничего никуда не отправляя. Векторы смысла книг
хранятся локально (`chrome.storage.local`). Модель удаляется кнопкой «Удалить модель» в настройках.

## Разрешения

- `tabs` — увидеть открытые вкладки, чтобы сохранить их, открыть сохранённые и показать «Стол».
- `storage` — хранить библиотеку локально.
- `favicon` — показывать значки сайтов из кэша Chrome.
- `alarms` — раз в час проверять, не пора ли сделать резервную копию.
- `downloads` (необязательное, только если вы включили резервные копии) — сохранять копию библиотеки файлом в «Загрузки/Polki» на вашем компьютере и удалять старые копии. Копии никуда не отправляются.
- `unlimitedStorage` — чтобы большие библиотеки (десятки тысяч вкладок) помещались в локальное хранилище. Данные всё так же остаются только у вас.

## Как удалить данные

- Отдельную книгу или ссылку — кнопкой «Убрать в архив»; архив очищается кнопкой «Очистить архив» или сам через 30 дней.
- Всё сразу — удалите расширение: Chrome сотрёт его хранилище.
- Перед удалением можно скачать копию библиотеки кнопкой «Скачать копию».

## Изменения и вопросы

Изменения этой политики публикуются в этом файле в репозитории
[github.com/XcenaX/polki](https://github.com/XcenaX/polki). Вопросы — через
[issues](https://github.com/XcenaX/polki/issues).

---

## Privacy policy (English)

Polki stores the tabs you save, your shelf and book names and notes only in your browser (`chrome.storage.local`).
The list of open tabs is read only to show it on the Desk and in the save dialog, and is not stored.
The extension sends no data anywhere: no analytics, ads, trackers or remote code.
Optional AI sorting: only after you press «Download model», the extension downloads the open multilingual-e5-small model files (~120 MB) from huggingface.co once and keeps them in the browser cache. No tab data is sent in that request; the model runs locally and processes tab titles and addresses on your device. It can be deleted in Settings.
Permissions: `tabs` (see, save and open tabs), `storage` (keep the library locally), `favicon` (site icons from Chrome's cache), `unlimitedStorage` (large libraries fit in local storage), `alarms` (check when a backup is due), optional `downloads` (save backup files to Downloads/Polki on your computer).
Uninstalling the extension deletes all its data. Questions: [github.com/XcenaX/polki/issues](https://github.com/XcenaX/polki/issues).
