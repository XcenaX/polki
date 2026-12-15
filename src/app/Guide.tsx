// Мини-гайд для тех, кто только поставил расширение: что это и как перенести открытые вкладки.
// Открывается сам при первом запуске, потом — карточкой «Как пользоваться» в настройках.
import * as Dialog from '@radix-ui/react-dialog';
import { Check, CircleCheck, Pin } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { setPrefs } from '../lib/storage';
import { MODELS } from '../lib/ai/engine';
import { isSavable } from '../lib/model';
import { pinLibraryTab } from './actions';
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
  art: string;
  title: string;
  body: ReactNode;
}

export function Guide() {
  const open = useStore((s) => s.guide);
  const ownPinned = useStore((s) => s.ownPinned);
  const onToolbar = useOnToolbar();
  const [step, setStep] = useState(0);
  // Выбор на втором слайде: по умолчанию ничего не скачиваем, а если модель уже есть — раскладывает ИИ.
  const [way, setWay] = useState<'inbox' | 'ai' | null>(null);
  useEffect(() => {
    if (open) setStep(0);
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
      art: '📚',
      title: '«Полки» — дом для ваших вкладок',
      body: (
        <>
          <p>Создавайте шкафы, например «Работа», «Учёба», «Отпуск», и расставляйте в них вкладки книгами. Нужное всегда найдётся поиском.</p>
          {onToolbar === true ? (
            <p className="guide-ok"><Check size={15} /> Значок «Полок» на панели Chrome: им сохраняют вкладку в один щелчок.</p>
          ) : (
            <p className="guide-tip">
              Закрепите значок: нажмите <b>🧩</b> справа от адресной строки и <b>📌</b> у «Полок». Им сохраняют вкладку в один щелчок.
            </p>
          )}
          {ownPinned === false && (
            <div className="guide-pin">
              <p>И закрепите эту вкладку, чтобы библиотека не закрылась случайно.</p>
              <button type="button" id="guide-pin" className="btn brass small" onClick={() => void pinLibraryTab()}>
                <Pin size={15} /> Закрепить вкладку
              </button>
            </div>
          )}
        </>
      ),
    },
    {
      art: '🗂️',
      title: count ? 'Перенесём ваши вкладки?' : 'Всё готово',
      body: count ? (
        <>
          <p>Сейчас открыто {plural(count, TABS)}. {count === 1 ? 'Её можно сразу поставить на полку.' : 'Их можно сразу поставить на полки.'}</p>
          <div className="guide-choices" role="radiogroup" aria-label="Как перенести вкладки">
            <button type="button" id="guide-import" role="radio" aria-checked={choice === 'inbox'} className={cls('guide-choice', choice === 'inbox' && 'on')} onClick={() => setWay('inbox')}>
              <CircleCheck size={18} className="guide-check" aria-hidden />
              <span className="guide-choice-art" aria-hidden>📥</span>
              <strong>Всё в «Неразобранное»</strong>
              <small>Быстро, а разложите потом сами</small>
            </button>
            <button type="button" id="guide-ai" role="radio" aria-checked={choice === 'ai'} className={cls('guide-choice ai', choice === 'ai' && 'on')} onClick={() => setWay('ai')}>
              <CircleCheck size={18} className="guide-check" aria-hidden />
              <span className="guide-choice-art" aria-hidden>✨</span>
              <strong>Разложит ИИ</strong>
              <small>{ai.ready ? 'Модель уже скачана' : `Скачает модель (${MODELS[ai.model].size} МБ) и сам создаст шкафы`}. Всё считается у вас, вкладки никуда не уходят</small>
            </button>
          </div>
        </>
      ) : (
        <p>Открытых вкладок пока нет. Сохраняйте их значком «Полок» на панели Chrome или со «Стола» справа вверху.</p>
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
          <div className="guide-art" aria-hidden>{current.art}</div>
          <Dialog.Title>{current.title}</Dialog.Title>
          <div className="guide-body">{current.body}</div>
          <div className="guide-dots" aria-hidden>
            {steps.map((s, i) => (
              <button key={s.title} type="button" tabIndex={-1} className={cls('dot', i === step && 'on')} onClick={() => setStep(i)} />
            ))}
          </div>
          <div className="actions-row">
            <button type="button" id="guide-next" className="btn brass" autoFocus onClick={next}>
              {last ? (count ? 'Продолжить' : 'Начать') : 'Далее'}
            </button>
            {step > 0 && (
              <button type="button" className="btn" onClick={() => setStep(step - 1)}>
                Назад
              </button>
            )}
            {(!last || count > 0) && (
              <button type="button" id="guide-skip" className="btn ghost danger-less" onClick={close}>
                Пропустить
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
      <span>Закрепите вкладку «Полок» — библиотека всегда будет под рукой и не закроется случайно.</span>
      <button type="button" id="pin-tab" className="btn brass small" onClick={() => void pinLibraryTab()}>
        Закрепить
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
        Не сейчас
      </button>
    </div>
  );
}
