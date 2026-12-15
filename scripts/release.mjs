// Выпуск новой версии: поднимает версию, проверяет сборку, коммитит, ставит метку и пушит.
// По метке vX.Y.Z GitHub сам загрузит пакет в Chrome Web Store (.github/workflows/publish.yml).
// Использование: npm run release [patch|minor|major] [-- --no-push] [-- --skip-build]
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const kind = args.find((a) => ['patch', 'minor', 'major'].includes(a)) ?? 'patch';
const push = !args.includes('--no-push');
const build = !args.includes('--skip-build');
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });
const out = (cmd) => execSync(cmd, { cwd: root, encoding: 'utf8' }).trim();

if (out('git status --porcelain')) {
  console.error('Сначала закоммитьте или отложите изменения: в рабочей папке есть незафиксированные правки.');
  process.exit(1);
}
const branch = out('git rev-parse --abbrev-ref HEAD');
if (branch !== 'main') console.warn(`Внимание: вы на ветке ${branch}, а не на main.`);

const manifestPath = path.join(root, 'public', 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const previous = manifest.version;
const [major, minor, patch] = manifest.version.split('.').map(Number);
const next = kind === 'major' ? `${major + 1}.0.0` : kind === 'minor' ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
if (out(`git tag --list v${next}`)) {
  console.error(`Метка v${next} уже есть.`);
  process.exit(1);
}

manifest.version = next;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
run(`npm version ${next} --no-git-tag-version --allow-same-version`);
if (build) run('npm run package');

run('git add public/manifest.json package.json package-lock.json');
run(`git commit -q -m "Версия ${next}"`);
run(`git tag -a v${next} -m "Версия ${next}"`);
console.log(`\nВерсия ${previous} → ${next}, метка v${next}.`);
if (push) {
  run('git push');
  run(`git push origin v${next}`);
  console.log('Отправлено. GitHub загрузит пакет в магазин: https://github.com/XcenaX/polki/actions/workflows/publish.yml');
} else {
  console.log(`Не отправлено (--no-push). Чтобы опубликовать: git push && git push origin v${next}`);
}
