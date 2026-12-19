// Мини-гайд для тех, кто только поставил расширение: что это и как перенести открытые вкладки.
// Открывается сам при первом запуске, потом — карточкой «Как пользоваться» в настройках.
import * as Dialog from '@radix-ui/react-dialog';
import { Check, CircleCheck, Pin } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { LANGS, t, tOther } from '../lib/i18n';
import { setPrefs } from '../lib/storage';
import { MODELS } from '../lib/ai/engine';
import { isSavable } from '../lib/model';
import { pinLibraryTab } from './actions';
import { chooseLang } from './lang';
import { importOpenTabs, sortOpenTabs } from './ai';
import { S, useStore } from './store';
import { cls, plural, TABS } from './ui';

// Есть ли значок «Полок» на панели Chrome (API есть не во всех версиях).
function useOnToolbar() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    const action = chrome.action as unknown as { getUserSettings?: () => Promise<{ isOnToolbar: boolean }> };
    action.getUserSettings?.().then((s) => setOn(s.isOnToolbar), () => setOn(null));
  }, []);
  return on;
}

interface Step {
  art?: string;
  // Заголовок только для экранного диктора (шаг выбора языка без лишнего текста).
  quiet?: boolean;
  title: string;
  body: ReactNode;
}

// Флаги рисуем сами: эмодзи-флаги в Windows показываются буквами «RU» и «GB».
const FLAG_RU = (
  <svg viewBox="0 0 60 40" width="60" height="40">
    <rect width="60" height="40" fill="#fff" />
    <rect y="13.33" width="60" height="13.34" fill="#0039a6" />
    <rect y="26.67" width="60" height="13.33" fill="#d52b1e" />
  </svg>
);
const FLAG_GB = (
  <svg viewBox="0 0 60 30" width="60" height="40" preserveAspectRatio="xMidYMid slice">
    <clipPath id="gb-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
    <rect width="60" height="30" fill="#012169" />
    <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
    <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#gb-t)" stroke="#c8102e" strokeWidth="4" />
    <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
    <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
  </svg>
);

export function Guide() {
  const open = useStore((s) => s.guide);
  const ownPinned = useStore((s) => s.ownPinned);
  const onToolbar = useOnToolbar();
  const lang = useStore((s) => s.lang);
  // Шаг 0 — выбор языка. Приложение пересобирается при смене языка, поэтому шаг держим в сторе.
  const step = useStore((s) => s.guideStep);
  const setStep = (n: number) => S().set({ guideStep: n });
  // Выбор на втором слайде: по умолчанию ничего не скачиваем, а если модель уже есть — раскладывает ИИ.
  const [way, setWay] = useState<'inbox' | 'ai' | null>(null);
  useEffect(() => {
    if (!open) S().set({ guideStep: 0 });
  }, [open]);

  const close = () => {
    S().set({ guide: false });
    void setPrefs({ guideSeen: true });
  };

  const tabs = useStore((s) => s.openTabs);
  const ai = useStore((s) => s.ai);
  const own = chrome.runtime.getURL('');
  const count = new Set(tabs.filter((t) => isSavable(t.url) && !t.url.startsWith(own)).map((t) => t.url)).size;
  const choice = way ?? (ai.ready ? 'ai' : 'inbox');
  const finish = (then?: () => void) => {
    close();
    then?.();
  };

  const steps: Step[] = [
    {
      // Первый экран без текста: два флага понятны и тому, кто не читает текущий язык.
      quiet: true,
      title: `${t('lang.pick')} · ${tOther('lang.pick')}`,
      body: (
        <>
          <div className="guide-choices lang" role="radiogroup" aria-label={t('lang.title')}>
            {LANGS.map((l) => (
              <button key={l} type="button" id={`guide-lang-${l}`} role="radio" aria-checked={lang === l} className={cls('guide-choice', lang === l && 'on')} onClick={() => chooseLang(l)}>
                <CircleCheck size={18} className="guide-check" aria-hidden />
                <span className="guide-choice-art flag" aria-hidden>{l === 'ru' ? FLAG_RU : FLAG_GB}</span>
                <strong>{t(l === 'ru' ? 'lang.ru' : 'lang.en')}</strong>
              </button>
            ))}
          </div>
        </>
      ),
    },
    {
      art: '📚',
      title: t('guide.welcome.title'),
      body: (
        <>
          <p>{t('guide.welcome.text')}</p>
          {onToolbar === true ? (
            <p className="guide-ok"><Check size={15} /> {t('guide.toolbar.ok')}</p>
          ) : (
            <p className="guide-tip">
              {t('guide.toolbar.tip1')}<b>🧩</b>{t('guide.toolbar.tip2')}<b>📌</b>{t('guide.toolbar.tip3')}
            </p>
          )}
          {ownPinned === false && (
            <div className="guide-pin">
              <p>{t('guide.pin.text')}</p>
              <button type="button" id="guide-pin" className="btn brass small" onClick={() => void pinLibraryTab()}>
                <Pin size={15} /> {t('guide.pin.btn')}
              </button>
            </div>
          )}
        </>
      ),
    },
    {
      art: '🗂️',
      title: count ? t('guide.move.title') : t('guide.ready.title'),
      body: count ? (
        <>
          <p>{t('guide.open', { tabs: plural(count, TABS) })} {count === 1 ? t('guide.open.one') : t('guide.open.many')}</p>
          <div className="guide-choices" role="radiogroup" aria-label={t('guide.how')}>
            <button type="button" id="guide-import" role="radio" aria-checked={choice === 'inbox'} className={cls('guide-choice', choice === 'inbox' && 'on')} onClick={() => setWay('inbox')}>
              <CircleCheck size={18} className="guide-check" aria-hidden />
              <span className="guide-choice-art" aria-hidden>📥</span>
              <strong>{t('guide.inbox.title')}</strong>
              <small>{t('guide.inbox.text')}</small>
            </button>
            <button type="button" id="guide-ai" role="radio" aria-checked={choice === 'ai'} className={cls('guide-choice ai', choice === 'ai' && 'on')} onClick={() => setWay('ai')}>
              <CircleCheck size={18} className="guide-check" aria-hidden />
              <span className="guide-choice-art" aria-hidden>✨</span>
              <strong>{t('guide.ai.title')}</strong>
              <small>{ai.ready ? t('guide.ai.ready') : t('guide.ai.download', { size: MODELS[ai.model].size })}{t('guide.ai.private')}</small>
            </button>
          </div>
        </>
      ) : (
        <p>{t('guide.empty')}</p>
      ),
    },
  ];
  const last = step === steps.length - 1;
  const next = () => {
    if (!last) setStep(step + 1);
    else if (count && choice === 'ai') finish(sortOpenTabs);
    else if (count) finish(importOpenTabs);
    else close();
  };
  const current = steps[step];

  return (
    <Dialog.Root open={open} onOpenChange={(value) => !value && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog guide" aria-describedby={undefined}>
          {current.art && <div className="guide-art" aria-hidden>{current.art}</div>}
          <Dialog.Title className={current.quiet ? 'sr-only' : undefined}>{current.title}</Dialog.Title>
          <div className="guide-body">{current.body}</div>
          <div className="guide-dots" aria-hidden>
            {steps.map((s, i) => (
              <button key={i} type="button" tabIndex={-1} className={cls('dot', i === step && 'on')} onClick={() => setStep(i)} />
            ))}
          </div>
          <div className="actions-row">
            <button type="button" id="guide-next" className="btn brass" autoFocus onClick={next}>
              {last ? (count ? t('guide.continue') : t('guide.start')) : t('guide.next')}
            </button>
            {step > 0 && (
              <button type="button" className="btn" onClick={() => setStep(step - 1)}>
                {t('guide.back')}
              </button>
            )}
            {(!last || count > 0) && (
              <button type="button" id="guide-skip" className="btn ghost danger-less" onClick={close}>
                {t('guide.skip')}
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Полоса с предложением закрепить вкладку «Полок» (пока не закреплена и не отказались).
export function PinOffer() {
  const ownPinned = useStore((s) => s.ownPinned);
  const dismissed = useStore((s) => s.pinDismissed);
  const guide = useStore((s) => s.guide);
  if (ownPinned !== false || dismissed || guide) return null;
  return (
    <div className="pin-offer" role="note">
      <Pin size={17} aria-hidden />
      <span>{t('pinoffer.text')}</span>
      <button type="button" id="pin-tab" className="btn brass small" onClick={() => void pinLibraryTab()}>
        {t('pinoffer.pin')}
      </button>
      <button
        type="button"
        id="pin-later"
        className="btn ghost small"
        onClick={() => {
          S().set({ pinDismissed: true });
          void setPrefs({ pinDismissed: true });
        }}
      >
        {t('pinoffer.later')}
      </button>
    </div>
  );
}
