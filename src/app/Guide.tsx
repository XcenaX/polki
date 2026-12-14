// Мини-гайд для тех, кто только поставил расширение. Открывается сам при первом запуске,
// потом — кнопкой «Как пользоваться» в каталоге.
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Pin } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { setPrefs } from '../lib/storage';
import { pinLibraryTab } from './actions';
import { S, useStore } from './store';
import { cls } from './ui';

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
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const close = () => {
    S().set({ guide: false });
    void setPrefs({ guideSeen: true });
  };

  const steps: Step[] = [
    {
      art: '📚',
      title: 'Добро пожаловать в «Полки»',
      body: (
        <>
          <p>Здесь вкладки хранятся как книги в домашней библиотеке.</p>
          <ul className="guide-list">
            <li><b>Шкаф</b> — раздел: «Работа», «Учёба», «Отпуск».</li>
            <li><b>Книга</b> — группа вкладок на полке шкафа.</li>
            <li><b>Оглавление</b> — ссылки внутри книги. Щёлкните, чтобы открыть.</li>
          </ul>
        </>
      ),
    },
    {
      art: '🗂️',
      title: 'Как поставить вкладку на полку',
      body: (
        <>
          <ul className="guide-list">
            <li><b>Значок «Полок» на панели Chrome</b> — сохранить текущую вкладку или всё окно.</li>
            <li><b>«Стол»</b> справа вверху — там лежат все открытые вкладки. Щёлкните по вкладке и выберите книгу или просто перетащите её на полку.</li>
          </ul>
          {onToolbar === true ? (
            <p className="guide-ok"><Check size={15} /> Значок уже закреплён на панели.</p>
          ) : (
            <p className="guide-tip">
              Значка не видно? Нажмите <b>🧩</b> справа от адресной строки и закрепите «Полки» кнопкой <b>📌</b>.
            </p>
          )}
        </>
      ),
    },
    {
      art: '✋',
      title: 'Всё переставляется',
      body: (
        <ul className="guide-list">
          <li>Перетаскивайте <b>книги</b> между полками и <b>ссылки</b> между книгами.</li>
          <li><b>Шкафы</b> двигаются за латунную табличку или в каталоге слева.</li>
          <li>Ненужное перетащите на <b>«Архив»</b>: там оно хранится 30 дней, его можно вернуть. Любое действие можно отменить.</li>
        </ul>
      ),
    },
    {
      art: '⌨️',
      title: 'Быстрый поиск',
      body: (
        <>
          <ul className="guide-list">
            <li><kbd>/</kbd> — искать на полках по названиям, адресам и заметкам.</li>
            <li><kbd>Ctrl K</kbd> — мгновенно перейти к любой книге, ссылке или действию.</li>
          </ul>
          {ownPinned === false ? (
            <div className="guide-pin">
              <p>Закрепите вкладку «Полок», чтобы библиотека всегда была под рукой и не закрылась случайно.</p>
              <button type="button" id="guide-pin" className="btn brass small" onClick={() => void pinLibraryTab()}>
                <Pin size={15} /> Закрепить вкладку
              </button>
            </div>
          ) : ownPinned ? (
            <p className="guide-ok"><Check size={15} /> Вкладка «Полок» закреплена.</p>
          ) : null}
        </>
      ),
    },
  ];
  const last = step === steps.length - 1;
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
            <button type="button" id="guide-next" className="btn brass" autoFocus onClick={() => (last ? close() : setStep(step + 1))}>
              {last ? 'Начать' : 'Далее'}
            </button>
            {step > 0 && (
              <button type="button" className="btn" onClick={() => setStep(step - 1)}>
                Назад
              </button>
            )}
            {!last && (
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
