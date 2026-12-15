// Интерфейс резервных копий: окно настроек и напоминание включить копии.
import * as Dialog from '@radix-ui/react-dialog';
import { FolderOpen, RotateCcw, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BACKUP_DEFAULTS, BACKUP_FOLDER, BACKUP_KEY, getBackup, hasDownloads, setBackup, type BackupResult, type BackupSettings } from '../lib/backup';
import { setPrefs } from '../lib/storage';
import { restoreFile } from './actions';
import { S, useStore } from './store';
import { agoPhrase, cls } from './ui';

export interface BackupStatus {
  settings: BackupSettings;
  granted: boolean;
}

// Состояние копий: читается из хранилища и обновляется, когда фоновый скрипт делает копию.
export function useBackup(): BackupStatus {
  const [status, setStatus] = useState<BackupStatus>({ settings: BACKUP_DEFAULTS, granted: false });
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      const [settings, granted] = await Promise.all([getBackup(), hasDownloads()]);
      if (alive) setStatus({ settings, granted });
    };
    const onStorage = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[BACKUP_KEY]) void refresh();
    };
    void refresh();
    chrome.storage.onChanged.addListener(onStorage);
    chrome.permissions.onAdded.addListener(refresh);
    chrome.permissions.onRemoved.addListener(refresh);
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(onStorage);
      chrome.permissions.onAdded.removeListener(refresh);
      chrome.permissions.onRemoved.removeListener(refresh);
    };
  }, []);
  return status;
}

export const backupActive = (s: BackupStatus) => s.granted && s.settings.enabled;

async function requestAndEnable(): Promise<boolean> {
  const granted = await chrome.permissions.request({ permissions: ['downloads'] }).catch(() => false);
  if (!granted) {
    S().notify('Без разрешения сохранять файлы копии делать нельзя');
    return false;
  }
  await setBackup({ enabled: true });
  await backupNow();
  return true;
}

export async function backupNow() {
  const result = (await chrome.runtime.sendMessage({ type: 'backup-now' })) as BackupResult | undefined;
  if (result?.ok) S().notify(`Копия сохранена: ${result.name?.split(/[\\/]/).slice(-2).join('/')}`);
  else S().notify(`Копию сделать не удалось: ${result?.error ?? 'нет ответа'}`);
  return result;
}

// Полоса-напоминание над полками, пока копии не включены.
export function BackupNudge() {
  const status = useBackup();
  const dismissed = useStore((s) => s.backupNudgeDismissed);
  const guide = useStore((s) => s.guide);
  if (backupActive(status) || dismissed || guide) return null;
  return (
    <div className="pin-offer backup-nudge" role="note">
      <ShieldAlert size={17} aria-hidden />
      <span>Включите резервные копии: раз в день библиотека будет сохраняться файлом в «Загрузки/{BACKUP_FOLDER}». Так её не потерять, даже если браузер сотрёт данные расширения.</span>
      <button type="button" id="backup-enable" className="btn brass small" onClick={() => void requestAndEnable()}>
        Включить
      </button>
      <button
        type="button"
        id="backup-later"
        className="btn ghost small"
        onClick={() => {
          S().set({ backupNudgeDismissed: true });
          void setPrefs({ backupNudgeDismissed: true });
        }}
      >
        Не сейчас
      </button>
    </div>
  );
}

export function BackupForm({ close }: { close: () => void }) {
  const status = useBackup();
  const { settings, granted } = status;
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const last = settings.files.at(-1);
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form backup-form">
      <Dialog.Title>Резервные копии</Dialog.Title>
      {granted && (
        <p id="backup-status" className={cls('backup-status', settings.error && 'error')}>
          {settings.error
            ? `Последняя попытка не удалась: ${settings.error}`
            : settings.lastSaved
              ? `Последняя копия: ${agoPhrase(settings.lastSaved)}, ${new Date(settings.lastSaved).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
              : 'Копий ещё не было'}
        </p>
      )}
      <p className="muted">
        Копия всей библиотеки сохраняется файлом в папку «Загрузки/{BACKUP_FOLDER}». Браузер может стереть данные расширения при сбое или
        обновлении — файл на диске это переживёт. Перед каждым обновлением «Полок» копия делается автоматически.
      </p>

      {!granted ? (
        <button type="button" id="backup-grant" className="btn brass" disabled={busy} onClick={() => void run(requestAndEnable)}>
          <ShieldCheck size={17} /> Включить автоматические копии
        </button>
      ) : (
        <>
          <label className="check">
            <input id="backup-enabled" type="checkbox" checked={settings.enabled} onChange={(e) => void setBackup({ enabled: e.target.checked })} />
            Делать копию автоматически
          </label>
          <div className="backup-row">
            <label className="field">
              <span>Как часто</span>
              <select id="backup-every" value={settings.every} disabled={!settings.enabled} onChange={(e) => void setBackup({ every: e.target.value as BackupSettings['every'] })}>
                <option value="day">раз в день</option>
                <option value="week">раз в неделю</option>
              </select>
            </label>
            <label className="field">
              <span>Хранить копий</span>
              <select id="backup-keep" value={settings.keep} onChange={(e) => void setBackup({ keep: Number(e.target.value) })}>
                {[3, 7, 14, 30].map((n) => (
                  <option key={n} value={n}>
                    последние {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="choice-list">
            <button type="button" id="backup-now" className="btn brass" disabled={busy} onClick={() => void run(backupNow)}>
              <ShieldCheck size={17} /> Сделать копию сейчас
            </button>
            {last && (
              <button type="button" id="backup-show" className="btn" onClick={() => chrome.downloads.show(last.id)}>
                <FolderOpen size={17} /> Показать в папке
              </button>
            )}
          </div>
        </>
      )}

      <button type="button" id="backup-restore" className="btn ghost" onClick={() => file.current?.click()}>
        <RotateCcw size={16} /> Восстановить из копии…
      </button>
      <input
        ref={file}
        id="backup-file"
        type="file"
        accept=".json"
        hidden
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (!picked) return;
          close();
          void restoreFile(picked);
        }}
      />
    </div>
  );
}
