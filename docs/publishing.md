# Публикация в Chrome Web Store

Новая версия уходит в магазин одной командой:

```sh
npm run release          # 2.0.0 → 2.0.1
npm run release minor    # 2.0.1 → 2.1.0
npm run release major    # 2.1.0 → 3.0.0
```

Команда поднимает версию в `public/manifest.json` и `package.json`, проверяет сборку, коммитит,
ставит метку `vX.Y.Z` и пушит. По метке GitHub ([Publish to Chrome Web Store](https://github.com/XcenaX/polki/actions/workflows/publish.yml)):

1. собирает пакет без `key` и личных данных (`npm run package`);
2. проверяет, что метка совпадает с версией в манифесте;
3. загружает пакет в магазин и отправляет его на проверку (Chrome Web Store API v2);
4. создаёт [релиз на GitHub](https://github.com/XcenaX/polki/releases) с готовым zip — его можно скачать и поставить без сборки.

Обычные пуши в `main` магазин не трогают. Каждое обновление магазин проверяет заново — от нескольких часов до нескольких дней.

## Однократная настройка

Через API нельзя создать расширение — только обновлять. Поэтому **первую версию** загрузите и отправьте на проверку
вручную в [кабинете разработчика](https://chrome.google.com/webstore/devconsole), заполнив «Описание продукта» и «Конфиденциальность».

### 1. Проект в Google Cloud и Chrome Web Store API

1. Создайте проект: <https://console.cloud.google.com/projectcreate> (имя любое, например `polki-publish`).
2. Включите API в этом проекте: <https://console.cloud.google.com/apis/library/chromewebstore.googleapis.com> → **Включить**.

### 2. Сервисный аккаунт и ключ

1. Откройте <https://console.cloud.google.com/iam-admin/serviceaccounts> (выбран ваш проект) → **Создать сервисный аккаунт**.
   Имя, например, `polki-publisher`. Роли выдавать не нужно — нажмите **Готово**.
2. Откройте созданный аккаунт → вкладка **Ключи** → **Добавить ключ** → **Создать новый ключ** → **JSON**.
   Скачается файл с ключом. Храните его как пароль и никуда не выкладывайте.
3. Скопируйте адрес аккаунта — вида `polki-publisher@ваш-проект.iam.gserviceaccount.com`.

### 3. Доступ сервисного аккаунта к кабинету

В [кабинете разработчика](https://chrome.google.com/webstore/devconsole) → **Аккаунт** найдите поле «Сервисный аккаунт»
(Service account), вставьте адрес из шага 2.3 и сохраните. У издателя может быть только один сервисный аккаунт.

Там же, в настройках издателя, скопируйте **ID издателя** (Publisher ID).

### 4. Секреты в GitHub

Откройте <https://github.com/XcenaX/polki/settings/secrets/actions> → **New repository secret** и создайте три секрета:

| Имя | Значение |
|---|---|
| `CWS_SERVICE_ACCOUNT` | всё содержимое JSON-файла ключа из шага 2.2 |
| `CWS_PUBLISHER_ID` | ID издателя из шага 3 |
| `CWS_EXTENSION_ID` | `ajofejgogffjcnjffcjkclhhipggjbok` — ID «Полок» в магазине |

После этого JSON-файл ключа с компьютера можно удалить.

### Проверка

Выпустите версию (`npm run release`) и откройте [Actions → Publish to Chrome Web Store](https://github.com/XcenaX/polki/actions/workflows/publish.yml).
Если секрет не задан или магазин вернул ошибку, шаг «Загрузить в Chrome Web Store» покажет, что именно не так.

Проверить связь с магазином без отправки на проверку можно и с компьютера:

```sh
npm run package
CWS_SERVICE_ACCOUNT="$(cat ключ.json)" CWS_PUBLISHER_ID=… CWS_EXTENSION_ID=ajofejgogffjcnjffcjkclhhipggjbok \
  npm run cws:publish -- release/polki-<версия>.zip --no-publish
```

### Вместо сервисного аккаунта — OAuth

Если удобнее OAuth-клиент с refresh-токеном ([как получить](https://developer.chrome.com/docs/webstore/using-api)),
задайте секреты `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN` вместо `CWS_SERVICE_ACCOUNT`.

## Если что-то пошло не так

- **«Метка vX, а в manifest.json версия Y»** — метку ставили вручную. Пользуйтесь `npm run release`.
- **Версия должна быть выше** — магазин не принимает пакет с той же или меньшей версией, чем уже загруженный.
- **Отправка не прошла после смены видимости** — если видимость меняли в кабинете, один раз опубликуйте вручную, дальше API заработает.
- Состояние проверки видно в кабинете разработчика.
