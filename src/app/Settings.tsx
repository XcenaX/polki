// Экран «Настройки»: всё служебное в одном месте, крупными карточками действий.
import { CircleHelp, Download, Languages, Sparkles, Moon, Pin, ShieldAlert, ShieldCheck, Sun, Upload, type LucideIcon } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { isFresh } from '../lib/backup';
import { LANGS, t, tOther } from '../lib/i18n';
import { chooseLang } from './lang';
import { FLAG_GB, FLAG_RU } from './flags';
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
  if (!backupActive({ settings, ...status })) return t('settings.backup.off');
  if (settings.error) return t('settings.backup.failed', { error: settings.error });
  if (!settings.lastSaved) return t('settings.backup.none');
  return t('settings.backup.last', { ago: agoPhrase(settings.lastSaved) });
}

export function SettingsView() {
  const theme = useStore((s) => s.theme);
  const pinned = useStore((s) => s.ownPinned);
  const backup = useBackup();
  const ai = useStore((s) => s.ai);
  const warn = backupWarn(backup);
  const lang = useStore((s) => s.lang);
  return (
    <div className="settings" id="settings">
      <Group title={t('settings.safety')}>
        <Card
          id="backup"
          icon={warn ? ShieldAlert : ShieldCheck}
          color={warn ? '#d9962b' : '#3f9a5c'}
          title={t('settings.backup.title')}
          text={backupNote(backup)}
          state={warn ? 'warn' : 'ok'}
          wide
          onClick={() => S().set({ dialog: { kind: 'backup' } })}
        />
        <Card id="export" icon={Download} color="#3f6fb5" title={t('settings.export.title')} text={t('settings.export.text')} onClick={exportLibrary} />
        <Card id="import" icon={Upload} color="#7a5bb0" title={t('settings.import.title')} text={t('settings.import.text')} onClick={() => S().set({ dialog: { kind: 'import' } })} />
      </Group>
      <Group title={t('settings.ai.group')}>
        <Card
          id="ai"
          icon={Sparkles}
          color="#b8913c"
          title={t('settings.ai.title')}
          text={ai.progress !== null ? t('settings.ai.progress', { pct: Math.round(ai.progress * 100) }) : ai.ready ? t('settings.ai.ready') : t('settings.ai.none', { size: MODELS[ai.model].size })}
          note={ai.progress !== null}
          wide
          onClick={() => S().set({ dialog: { kind: 'ai' } })}
        />
      </Group>
      <Group title={t('settings.look')}>
        <Card
          id="theme"
          icon={theme === 'dark' ? Sun : Moon}
          color={theme === 'dark' ? '#c9962b' : '#4a4f86'}
          title={theme === 'dark' ? t('settings.day.title') : t('settings.night.title')}
          text={theme === 'dark' ? t('settings.day.text') : t('settings.night.text')}
          onClick={toggleTheme}
        />
        <Card
          id="pin-settings"
          icon={Pin}
          color="#b5523f"
          title={pinned ? t('settings.pinned.title') : t('settings.pin.title')}
          text={pinned ? t('settings.pinned.text') : t('settings.pin.text')}
          disabled={Boolean(pinned)}
          onClick={() => void pinLibraryTab()}
        />
        <div className="setting-card lang-card" id="lang-settings" style={{ '--c': '#3f8fa3' } as CSSProperties}>
          <span className="setting-icon" aria-hidden>
            <Languages size={30} strokeWidth={1.8} />
          </span>
          <span className="setting-text">
            <strong>{tOther('lang.title')}</strong>
          </span>
          <span className="lang-switch" role="radiogroup" aria-label={tOther('lang.title')}>
            {LANGS.map((l) => (
              <button key={l} type="button" role="radio" id={`lang-${l}`} aria-checked={lang === l} className={cls('lang-chip', lang === l && 'on')} onClick={() => chooseLang(l)}>
                <span className="lang-flag" aria-hidden>{l === 'ru' ? FLAG_RU : FLAG_GB}</span>
                {t(l === 'ru' ? 'lang.ru' : 'lang.en')}
              </button>
            ))}
          </span>
        </div>
      </Group>
      <Group title={t('settings.help')}>
        <Card id="guide" icon={CircleHelp} color="#2f8a7a" title={t('settings.guide.title')} text={t('settings.guide.text')} onClick={() => S().set({ guide: true })} />
        <Card
          id="support"
          logo="icons/boosty.svg"
          color="#ef7829"
          title={t('settings.support.title')}
          text={t('settings.support.text')}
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
      {state && <span className="setting-dot" aria-label={state === 'ok' ? t('settings.ok') : t('settings.attention')} />}
    </button>
  );
}
