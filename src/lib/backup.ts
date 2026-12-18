// Автоматические резервные копии библиотеки в файл: «Загрузки/Polki/polki-ГГГГ-ММ-ДД_ЧЧ-мм-сс.json».
// Файл на диске переживает то, от чего не спасает хранилище расширения: сбой браузера, сброс профиля,
// неудачное обновление. Пишет фоновый скрипт (по расписанию и перед обновлением расширения).
// Разрешение «downloads» необязательное: его просят по кнопке, чтобы обновление не отключало расширение.
import { t } from './i18n';
import { DAY } from './model';
import { KEY } from './storage';

export const BACKUP_KEY = 'backup';
export const BACKUP_FOLDER = 'Polki';

export interface BackupFile {
  id: number;
  at: number;
  name: string;
}

export interface BackupSettings {
  enabled: boolean;
  every: 'day' | 'week';
  keep: number;
  last?: number; // когда последний раз проверяли или сохраняли
  lastSaved?: number; // когда последний раз реально записали файл
  lastRev?: string;
  files: BackupFile[];
  error?: string;
}

export const BACKUP_DEFAULTS: BackupSettings = { enabled: true, every: 'day', keep: 7, files: [] };

export async function getBackup(): Promise<BackupSettings> {
  const stored = (await chrome.storage.local.get(BACKUP_KEY))[BACKUP_KEY] as Partial<BackupSettings> | undefined;
  return { ...BACKUP_DEFAULTS, ...(stored ?? {}) };
}

export async function setBackup(patch: Partial<BackupSettings>) {
  const current = await getBackup();
  await chrome.storage.local.set({ [BACKUP_KEY]: { ...current, ...patch } });
}

export const hasDownloads = () => chrome.permissions.contains({ permissions: ['downloads'] });

const period = (s: BackupSettings) => (s.every === 'week' ? 7 : 1) * DAY;

// Пора ли делать копию (с запасом в 5 минут, чтобы часовой будильник не промахивался).
export const isDue = (s: BackupSettings, now = Date.now()) => s.enabled && (!s.last || now - s.last >= period(s) - 5 * 60_000);

// Копия считается свежей, пока не прошло два периода.
export const isFresh = (s: BackupSettings, now = Date.now()) => Boolean(s.lastSaved) && now - s.lastSaved! < 2 * period(s);

function stamp(date: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}_${p(date.getHours())}-${p(date.getMinutes())}-${p(date.getSeconds())}`;
}

function dataUrl(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:application/json;base64,${btoa(binary)}`;
}

export type BackupReason = 'auto' | 'manual' | 'update';
export interface BackupResult {
  ok: boolean;
  skipped?: boolean;
  name?: string;
  id?: number;
  error?: string;
}

export async function writeBackup(reason: BackupReason): Promise<BackupResult> {
  if (!(await hasDownloads())) return { ok: false, error: t('backupfile.noPermission') };
  const lib = (await chrome.storage.local.get(KEY))[KEY] as { rev?: string } | undefined;
  if (!lib) return { ok: false, error: t('backupfile.noLibrary') };
  const settings = await getBackup();
  const now = Date.now();
  // По расписанию сохраняем только если библиотека менялась с прошлой копии.
  if (reason === 'auto' && settings.lastRev && settings.lastRev === lib.rev && settings.files.length) {
    await setBackup({ last: now });
    return { ok: true, skipped: true };
  }

  const text = JSON.stringify(
    { ...lib, backup: { at: new Date(now).toISOString(), reason, version: chrome.runtime.getManifest().version } },
    null,
    1,
  );
  const suffix = reason === 'update' ? '_before-update' : '';
  try {
    const id = await chrome.downloads.download({
      url: dataUrl(text),
      filename: `${BACKUP_FOLDER}/polki-${stamp(new Date(now))}${suffix}.json`,
      conflictAction: 'uniquify',
      saveAs: false,
    });
    let item: chrome.downloads.DownloadItem | undefined;
    for (let i = 0; i < 300; i++) {
      [item] = await chrome.downloads.search({ id });
      if (!item || item.state !== 'in_progress') break;
      await new Promise((r) => setTimeout(r, 100));
    }
    if (!item || item.state !== 'complete') throw new Error(item?.error ? t('backupfile.downloadError', { error: item.error }) : t('backupfile.notSaved'));

    // Храним последние N копий, старые удаляем с диска.
    const files = [...settings.files, { id, at: now, name: item.filename }];
    const old = files.length > settings.keep ? files.splice(0, files.length - settings.keep) : [];
    for (const file of old) {
      await chrome.downloads.removeFile(file.id).catch(() => undefined);
      await chrome.downloads.erase({ id: file.id }).catch(() => undefined);
    }
    await setBackup({ last: now, lastSaved: now, lastRev: lib.rev, files, error: undefined });
    return { ok: true, name: item.filename, id };
  } catch (error) {
    const message = (error as Error)?.message ?? String(error);
    await setBackup({ error: message });
    return { ok: false, error: message };
  }
}

export async function backupIfDue() {
  const settings = await getBackup();
  if (isDue(settings) && (await hasDownloads())) await writeBackup('auto');
}
