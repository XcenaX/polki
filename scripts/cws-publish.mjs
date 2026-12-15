// Загрузка пакета в Chrome Web Store и отправка на проверку (Chrome Web Store API v2).
// Использование: node scripts/cws-publish.mjs release/polki-2.0.1.zip [--dry-run] [--no-publish]
//                node scripts/cws-publish.mjs --check   (только войти и показать состояние в магазине)
//
// Переменные окружения (в GitHub — секреты репозитория):
//   CWS_PUBLISHER_ID     ID издателя (кабинет разработчика → «Издатель» → «Настройки»)
//   CWS_EXTENSION_ID     ID расширения в магазине (32 буквы)
//   CWS_SERVICE_ACCOUNT  содержимое JSON-ключа сервисного аккаунта
//   — или вместо него OAuth: CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN
// Для проверки на поддельном сервере: CWS_API_BASE, CWS_TOKEN_URL.
import crypto from 'node:crypto';
import fs from 'node:fs';

const API = (process.env.CWS_API_BASE || 'https://chromewebstore.googleapis.com').replace(/\/$/, '');
const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';
const args = process.argv.slice(2);
const zip = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const noPublish = args.includes('--no-publish');
const checkOnly = args.includes('--check');
const env = process.env;

function fail(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

const missing = ['CWS_PUBLISHER_ID', 'CWS_EXTENSION_ID'].filter((k) => !env[k]);
const auth = env.CWS_SERVICE_ACCOUNT ? 'service-account' : env.CWS_REFRESH_TOKEN ? 'oauth' : null;
if (!auth) missing.push('CWS_SERVICE_ACCOUNT (или CWS_CLIENT_ID + CWS_CLIENT_SECRET + CWS_REFRESH_TOKEN)');
if (auth === 'oauth') missing.push(...['CWS_CLIENT_ID', 'CWS_CLIENT_SECRET'].filter((k) => !env[k]));
if (missing.length) fail(`Не заданы секреты: ${missing.join(', ')}. Как их получить — docs/publishing.md`);
if (!checkOnly && (!zip || !fs.existsSync(zip))) fail(`Нет файла пакета: ${zip ?? '(не указан)'}. Сначала: npm run package`);

const item = `${API}/v2/publishers/${encodeURIComponent(env.CWS_PUBLISHER_ID)}/items/${encodeURIComponent(env.CWS_EXTENSION_ID)}`;
const uploadUrl = `${API}/upload/v2/publishers/${encodeURIComponent(env.CWS_PUBLISHER_ID)}/items/${encodeURIComponent(env.CWS_EXTENSION_ID)}:upload`;

async function accessToken() {
  let url;
  let body;
  if (auth === 'service-account') {
    let key;
    try {
      key = JSON.parse(env.CWS_SERVICE_ACCOUNT);
    } catch {
      fail('CWS_SERVICE_ACCOUNT — не JSON. Вставьте в секрет содержимое JSON-ключа целиком.');
    }
    url = env.CWS_TOKEN_URL || key.token_uri || 'https://oauth2.googleapis.com/token';
    const now = Math.floor(Date.now() / 1000);
    const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: key.client_email, scope: SCOPE, aud: url, iat: now, exp: now + 3600 })}`;
    const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), key.private_key).toString('base64url');
    body = new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` });
  } else {
    url = env.CWS_TOKEN_URL || 'https://oauth2.googleapis.com/token';
    body = new URLSearchParams({ client_id: env.CWS_CLIENT_ID, client_secret: env.CWS_CLIENT_SECRET, refresh_token: env.CWS_REFRESH_TOKEN, grant_type: 'refresh_token' });
  }
  const response = await fetch(url, { method: 'POST', body });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || !json.access_token) fail(`Не удалось получить токен Google (${response.status}): ${JSON.stringify(json)}`);
  return json.access_token;
}

async function call(method, url, token, body, headers = {}) {
  const response = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, ...headers }, body });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  if (!response.ok) fail(`${method} ${url.replace(API, '')} → ${response.status}: ${text}`);
  return json;
}

// Ищет в ответе поле состояния загрузки, как бы оно ни называлось (uploadState, lastAsyncUploadState…).
const uploadState = (json) => {
  const found = JSON.stringify(json).match(/"(?:\w*[uU]ploadState)"\s*:\s*"([A-Z_]+)"/);
  return found ? found[1] : '';
};

if (checkOnly) {
  const token = await accessToken();
  console.log('Токен Google получен.');
  const status = await call('GET', `${item}:fetchStatus`, token);
  console.log('Состояние в магазине:', JSON.stringify(status, null, 2));
  console.log('Проверка прошла: ключ, ID издателя и ID расширения подходят, доступ у сервисного аккаунта есть.');
  process.exit(0);
}

const size = Math.round(fs.statSync(zip).size / 1024);
console.log(`Пакет: ${zip} (${size} КБ), издатель ${env.CWS_PUBLISHER_ID}, расширение ${env.CWS_EXTENSION_ID}, вход: ${auth}`);
if (dryRun) {
  console.log(`[dry-run] POST ${uploadUrl}`);
  console.log(`[dry-run] POST ${item}:publish`);
  process.exit(0);
}

const token = await accessToken();
console.log('Токен Google получен.');

let upload = await call('POST', uploadUrl, token, fs.readFileSync(zip), { 'Content-Type': 'application/zip' });
console.log('Загрузка:', JSON.stringify(upload));
let state = uploadState(upload);
for (let i = 0; i < 24 && /IN_PROGRESS|PENDING/.test(state); i++) {
  await new Promise((r) => setTimeout(r, 5000));
  upload = await call('GET', `${item}:fetchStatus`, token);
  state = uploadState(upload);
  console.log('Обработка пакета:', state || JSON.stringify(upload));
}
if (/FAIL|ERROR/.test(state)) fail(`Магазин не принял пакет: ${JSON.stringify(upload)}`);

if (noPublish) {
  console.log('Пакет загружен, отправка на проверку пропущена (--no-publish).');
  process.exit(0);
}
const published = await call('POST', `${item}:publish`, token, '{}', { 'Content-Type': 'application/json' });
console.log('Отправка на проверку:', JSON.stringify(published));
const status = await call('GET', `${item}:fetchStatus`, token);
console.log('Состояние в магазине:', JSON.stringify(status));
console.log('Готово: обновление отправлено на проверку. После одобрения магазин опубликует его сам.');
