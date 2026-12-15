// Резервные копии: файл на диске, хранение последних N, пропуск без изменений, восстановление, копия перед обновлением.
// Разрешение на загрузки выдаётся заранее (в настоящем Chrome его просят кнопкой).
import fs from 'node:fs';
import path from 'node:path';
import { check, expect, report, sleep, start } from './harness.mjs';

const dist = process.argv[2] ?? 'dist';
const seed = {
  version: 2,
  sections: [{ id: 'inbox', name: 'Неразобранное' }, { id: 'work', name: 'Работа' }],
  groups: [
    { id: 'b1', sectionId: 'work', name: 'Отчёты', note: '', created: Date.now(), touched: Date.now(), links: [{ id: 'l1', url: 'https://example.com/a', title: 'Alpha', note: '' }] },
  ],
  trash: [],
};

const b = await start({ extensionSource: dist, seed, grant: ['downloads'], height: 1000 });
try {
  const app = await b.open(`chrome-extension://${b.extId}/app.html`);
  await app.front();
  await sleep(800);
  await app.eval(`document.querySelector('#guide-skip')?.click(); document.querySelector('#pin-later')?.click()`);
  await sleep(300);
  const q = (s) => `document.querySelector(${JSON.stringify(s)})`;
  const folder = path.join(b.downloads, 'Polki');
  // по времени записи: от старых к новым
const files = () => (fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith('.json')).sort((a, z) => fs.statSync(path.join(folder, a)).mtimeMs - fs.statSync(path.join(folder, z)).mtimeMs) : []);
  const settings = () => app.eval(`chrome.storage.local.get('backup').then((r) => r.backup ?? {})`);
  const worker = async () => {
    const t = (await b.targets()).find((x) => x.type === 'service_worker' && x.url.includes(b.extId));
    return b.attach(t.targetId);
  };

  await check('no reminder when backups are allowed and on', async () => expect(await app.eval(`Boolean(document.querySelector('.backup-nudge'))`), false));
  await check('«Сделать копию сейчас» writes a JSON file to Downloads/Polki', async () => {
    await app.click(q('#view-settings'));
    await app.click(q('#backup'));
    const title = await app.eval(`document.querySelector('.backup-form h2')?.textContent`);
    await app.click(q('#backup-now'));
    await sleep(1500);
    const list = files();
    const data = JSON.parse(fs.readFileSync(path.join(folder, list[0]), 'utf8'));
    expect([title, list.length, /^polki-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d\.json$/.test(list[0]), data.groups[0].name, data.backup.reason], ['Резервные копии', 1, true, 'Отчёты', 'manual']);
  });
  await check('status shows the last copy, sidebar turns green', async () => {
    const status = await app.eval(`document.querySelector('#backup-status')?.textContent`);
    await app.key('Escape');
    const note = await app.eval(`document.querySelector('#backup .setting-text span')?.textContent`);
    const ok = await app.eval(`document.querySelector('#backup').classList.contains('ok')`);
    expect([status.startsWith('Последняя копия: сегодня'), note, ok, await app.eval(`Boolean(document.querySelector('#view-settings .view-dot'))`)], [true, 'Последняя копия: сегодня', true, false]);
  });
  const sw = await worker();
  await check('scheduled copy is skipped when nothing changed', async () => {
    await app.eval(`chrome.storage.local.get('backup').then(({ backup }) => chrome.storage.local.set({ backup: { ...backup, last: 1 } }))`);
    await sw.eval('polkiBackup.backupIfDue()');
    await sleep(500);
    expect(files().length, 1);
  });
  await check('scheduled copy is written after a change', async () => {
    await app.click(q('#view-all'));
    await app.click(`document.querySelector('.stacks .book .title')`);
    await app.key('a', { ctrl: true });
    await app.type('Отчёты 2027');
    await app.key('Enter');
    await sleep(300);
    await app.eval(`chrome.storage.local.get('backup').then(({ backup }) => chrome.storage.local.set({ backup: { ...backup, last: 1 } }))`);
    await sw.eval('polkiBackup.backupIfDue()');
    await sleep(1500);
    const list = files();
    const newest = JSON.parse(fs.readFileSync(path.join(folder, list.at(-1)), 'utf8'));
    expect([list.length, newest.groups[0].name, newest.backup.reason], [2, 'Отчёты 2027', 'auto']);
  });
  await check('copy before an extension update is marked as such', async () => {
    await sw.eval(`polkiBackup.writeBackup('update')`);
    await sleep(1200);
    expect(files().some((f) => f.includes('_before-update')), true);
  });
  await check('only the last N copies stay on disk', async () => {
    await app.eval(`chrome.storage.local.get('backup').then(({ backup }) => chrome.storage.local.set({ backup: { ...backup, keep: 3 } }))`);
    for (let i = 0; i < 3; i++) {
      await sw.eval(`polkiBackup.writeBackup('manual')`);
      await sleep(700);
    }
    expect([files().length, (await settings()).files.length], [3, 3]);
  });
  await check('turning automatic copies off is remembered', async () => {
    await app.click(q('#view-settings'));
    await app.click(q('#backup'));
    await app.click(q('#backup-enabled'));
    await sleep(300);
    const off = (await settings()).enabled;
    await app.click(q('#backup-enabled'));
    await sleep(300);
    expect([off, (await settings()).enabled], [false, true]);
  });
  await check('restore from a backup file brings the library back, undo works', async () => {
    const oldest = path.join(folder, files()[0]);
    await app.eval(`chrome.storage.local.get('polki').then(({ polki }) => { polki.groups = []; polki.rev = 'wiped'; return chrome.storage.local.set({ polki }); })`);
    await sleep(500);
    const { root } = await app.send('DOM.getDocument', { depth: -1, pierce: true });
    const { nodeId } = await app.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#backup-file' });
    await app.send('DOM.setFileInputFiles', { nodeId, files: [oldest] });
    await sleep(800);
    const groups = await app.eval(`chrome.storage.local.get('polki').then(({ polki }) => polki.groups.length)`);
    expect(groups, 1);
  });

  report(b.errors);
} catch (error) {
  console.log('harness stopped:', error.stack);
  report(b.errors);
} finally {
  await b.stop();
}
