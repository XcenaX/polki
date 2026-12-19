// Окно «Что нового» после обновления из магазина: один раз, с короткими пунктами новой версии.
import * as Dialog from '@radix-ui/react-dialog';
import { Languages, Sparkles } from 'lucide-react';
import { has, t, tOther, type Key } from '../lib/i18n';
import { setPrefs } from '../lib/storage';
import { S, useStore } from './store';

const minor = (v?: string) => (v ? v.split('.').slice(0, 2).join('.') : '');
const items = (ver: string) => Array.from({ length: 9 }, (_, i) => `news.${ver}.${i + 1}`).filter(has) as Key[];

// Какую версию показать: новая «x.y» отличается от последней виденной и для неё есть пункты.
export function newsFor(seen: string | undefined, current: string) {
  const ver = minor(current);
  return minor(seen) !== ver && items(ver).length ? ver : null;
}

export function WhatsNew() {
  const ver = useStore((s) => s.news);
  const guide = useStore((s) => s.guide);
  const close = (then?: () => void) => {
    S().set({ news: null });
    void setPrefs({ seenVersion: chrome.runtime.getManifest().version });
    then?.();
  };
  if (!ver) return null;
  return (
    <Dialog.Root open={!guide} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog guide news" id="whats-new" aria-describedby={undefined}>
          <div className="guide-art" aria-hidden><Sparkles size={30} /></div>
          <Dialog.Title>{t('news.title', { version: ver })}</Dialog.Title>
          <ul className="news-list">
            {items(ver).map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
          <div className="actions-row">
            <button type="button" id="news-ok" className="btn brass" autoFocus onClick={() => close()}>
              {t('news.ok')}
            </button>
            {ver === '2.3' && (
              <button type="button" id="news-lang" className="btn" onClick={() => close(() => S().set({ view: 'settings' }))}>
                <Languages size={15} /> {tOther('news.openLang')}
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
