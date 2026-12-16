// Экран «Настройки»: всё служебное в одном месте, крупными карточками действий.
import { CircleHelp, Download, Sparkles, Moon, Pin, ShieldAlert, ShieldCheck, Sun, Upload, type LucideIcon } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { isFresh } from '../lib/backup';
import { exportLibrary, pinLibraryTab, toggleTheme } from './actions';
import { backupActive, useBackup, type BackupStatus } from './Backup';
import { DEVELOPER } from './Contacts';
import { MODELS } from '../lib/ai/engine';
import { S, useStore } from './store';
import { agoPhrase, cls } from './ui';

// Нужно ли внимание к копиям: выключены, ошибка или давно не было.
export function backupWarn(status: BackupStatus) {
  return !backupActive(status) || Boolean(status.settings.error) || !isFresh(status.settings);
}

function backupNote({ settings, ...status }: BackupStatus) {
  if (!backupActive({ settings, ...status })) return 'Выключены — включите, чтобы не потерять библиотеку';
  if (settings.error) return `Последняя попытка не удалась: ${settings.error}`;
  if (!settings.lastSaved) return 'Включены, копий ещё не было';
  return `Последняя копия: ${agoPhrase(settings.lastSaved)}`;
}

export function SettingsView() {
  const theme = useStore((s) => s.theme);
  const pinned = useStore((s) => s.ownPinned);
  const backup = useBackup();
  const ai = useStore((s) => s.ai);
  const warn = backupWarn(backup);
  return (
    <div className="settings" id="settings">
      <Group title="Сохранность">
        <Card
          id="backup"
          icon={warn ? ShieldAlert : ShieldCheck}
          color={warn ? '#d9962b' : '#3f9a5c'}
          title="Резервные копии"
          text={backupNote(backup)}
          state={warn ? 'warn' : 'ok'}
          wide
          onClick={() => S().set({ dialog: { kind: 'backup' } })}
        />
        <Card id="export" icon={Download} color="#3f6fb5" title="Скачать копию" text="Вся библиотека одним файлом — чтобы перенести на другой компьютер" onClick={exportLibrary} />
        <Card id="import" icon={Upload} color="#7a5bb0" title="Импорт" text="Из OneTab, списка ссылок или файла копии" onClick={() => S().set({ dialog: { kind: 'import' } })} />
      </Group>
      <Group title="Умная раскладка">
        <Card
          id="ai"
          icon={Sparkles}
          color="#b8913c"
          title="ИИ раскладывает вкладки"
          text={ai.progress !== null ? `Скачиваю модель… ${Math.round(ai.progress * 100)}%` : ai.ready ? `Модель готова. Разложить «Неразобранное» по полкам` : `Модель не скачана. Скачать ${MODELS[ai.model].size} МБ и разложить вкладки по шкафам`}
          note={ai.progress !== null}
          wide
          onClick={() => S().set({ dialog: { kind: 'ai' } })}
        />
      </Group>
      <Group title="Оформление">
        <Card
          id="theme"
          icon={theme === 'dark' ? Sun : Moon}
          color={theme === 'dark' ? '#c9962b' : '#4a4f86'}
          title={theme === 'dark' ? 'Дневной зал' : 'Ночной зал'}
          text={theme === 'dark' ? 'Светлая тема: бумага и светлое дерево' : 'Тёмная тема: тёплый свет лампы'}
          onClick={toggleTheme}
        />
        <Card
          id="pin-settings"
          icon={Pin}
          color="#b5523f"
          title={pinned ? 'Вкладка закреплена' : 'Закрепить вкладку'}
          text={pinned ? 'Библиотека всегда под рукой слева в ряду вкладок' : 'Библиотека будет всегда под рукой и не закроется случайно'}
          disabled={Boolean(pinned)}
          onClick={() => void pinLibraryTab()}
        />
      </Group>
      <Group title="Помощь и поддержка">
        <Card id="guide" icon={CircleHelp} color="#2f8a7a" title="Как пользоваться" text="Короткий гайд: шкафы, книги, стол и быстрый поиск" onClick={() => S().set({ guide: true })} />
        <Card
          id="support"
          logo="icons/boosty.svg"
          color="#ef7829"
          title="Поддержать проект"
          text="«Полки» бесплатные. Подписка на Boosty за 49 ₽ даёт голос за то, что я сделаю дальше"
          onClick={() => window.open(DEVELOPER.boosty, '_blank', 'noopener')}
        />
      </Group>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-group">
      <h2>{title}</h2>
      <div className="settings-grid">{children}</div>
    </section>
  );
}

// На карточке только заголовок. Подробности во всплывающей подсказке,
// а под заголовком пишем только то, что требует внимания (копии выключены, идёт скачивание).
function Card({ id, icon: Icon, logo, color, title, text, state, note, wide, disabled, onClick }: {
  id: string;
  icon?: LucideIcon;
  logo?: string;
  note?: boolean;
  color: string;
  title: string;
  text: string;
  state?: 'ok' | 'warn';
  wide?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      id={id}
      className={cls('setting-card', state, wide && 'wide')}
      style={{ '--c': color } as CSSProperties}
      title={text}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="setting-icon" aria-hidden>
        {logo ? <img src={logo} alt="" /> : Icon && <Icon size={30} strokeWidth={1.8} />}
      </span>
      <span className="setting-text">
        <strong>{title}</strong>
        {(note || state === 'warn') && <span>{text}</span>}
      </span>
      {state && <span className="setting-dot" aria-label={state === 'ok' ? 'в порядке' : 'нужно внимание'} />}
    </button>
  );
}
