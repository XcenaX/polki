// Пакет для Chrome Web Store: release/polki-<версия>.zip.
// Отличия от dist/: нет поля "key" (магазин назначает свой ID и не принимает пакеты с ним)
// и нет public/seed.json (личная стартовая библиотека не должна уезжать в магазин).
// Использование: npm run package
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist');
const out = path.join(root, 'release');
const stage = path.join(out, 'polki-store');

if (!fs.existsSync(path.join(dist, 'manifest.json'))) throw new Error('Сначала соберите расширение: npm run build');
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(dist, stage, { recursive: true });
fs.rmSync(path.join(stage, 'seed.json'), { force: true });

const manifestPath = path.join(stage, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
delete manifest.key;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
// Описание в магазине — до 132 символов. Если оно из _locales, проверяем каждый язык.
const descriptions = { manifest: manifest.description };
const localesDir = path.join(stage, '_locales');
if (fs.existsSync(localesDir)) {
  if (!manifest.default_locale) throw new Error('Есть _locales, но в manifest.json нет default_locale');
  for (const lang of fs.readdirSync(localesDir)) {
    const messages = JSON.parse(fs.readFileSync(path.join(localesDir, lang, 'messages.json'), 'utf8'));
    for (const field of ['name', 'short_name', 'description']) {
      const ref = /^__MSG_(\w+)__$/.exec(manifest[field] ?? '')?.[1];
      if (ref && !messages[ref]) throw new Error(`В _locales/${lang} нет строки ${ref} для поля ${field}`);
    }
    const ref = /^__MSG_(\w+)__$/.exec(manifest.description)?.[1];
    if (ref) descriptions[lang] = messages[ref].message;
  }
}
for (const [lang, text] of Object.entries(descriptions)) {
  if (text.length > 132) throw new Error(`Описание (${lang}) длиннее 132 символов: ${text.length}`);
}

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else files.push(full);
  }
})(stage);
files.sort();

// Обычный zip (deflate) без сторонних пакетов.
const DOS_TIME = 0;
const DOS_DATE = (2026 - 1980) << 9 | 1 << 5 | 1;
const locals = [];
const central = [];
let offset = 0;
for (const file of files) {
  const name = Buffer.from(path.relative(stage, file).split(path.sep).join('/'), 'utf8');
  const data = fs.readFileSync(file);
  const packed = zlib.deflateRawSync(data, { level: 9 });
  const crc = zlib.crc32(data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x0800, 6); // имена в UTF-8
  header.writeUInt16LE(8, 8);
  header.writeUInt16LE(DOS_TIME, 10);
  header.writeUInt16LE(DOS_DATE, 12);
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(packed.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(name.length, 26);
  locals.push(header, name, packed);
  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(20, 4);
  entry.writeUInt16LE(20, 6);
  entry.writeUInt16LE(0x0800, 8);
  entry.writeUInt16LE(8, 10);
  entry.writeUInt16LE(DOS_TIME, 12);
  entry.writeUInt16LE(DOS_DATE, 14);
  entry.writeUInt32LE(crc, 16);
  entry.writeUInt32LE(packed.length, 20);
  entry.writeUInt32LE(data.length, 24);
  entry.writeUInt16LE(name.length, 28);
  entry.writeUInt32LE(offset, 42);
  central.push(entry, name);
  offset += header.length + name.length + packed.length;
}
const centralSize = central.reduce((n, b) => n + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralSize, 12);
end.writeUInt32LE(offset, 16);

const zipPath = path.join(out, `polki-${manifest.version}.zip`);
fs.writeFileSync(zipPath, Buffer.concat([...locals, ...central, end]));
console.log(`${path.relative(root, zipPath)}: ${files.length} файлов, ${Math.round(fs.statSync(zipPath).size / 1024)} КБ`);
console.log(`распакованная копия для проверки: ${path.relative(root, stage)}`);
