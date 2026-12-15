// Карточка «Контакты разработчика»: Telegram и исходный код.
// Форкам достаточно поменять DEVELOPER ниже.
import * as Dialog from '@radix-ui/react-dialog';
import { GitBranch, Heart, Send } from 'lucide-react';

export const DEVELOPER = {
  telegram: 'XcenaX',
  repo: 'https://github.com/XcenaX/polki',
  boosty: 'https://boosty.to/xcenax',
};

export function ContactsCard({ close }: { close: () => void }) {
  const telegram = `https://t.me/${DEVELOPER.telegram}`;
  return (
    <div className="contacts">
      <div className="contacts-art" aria-hidden>
        <img src="icons/128.png" alt="" />
      </div>
      <Dialog.Title>Контакты разработчика</Dialog.Title>
      <p className="muted">
        Нашли ошибку, есть идея, чего не хватает в «Полках», или нужно похожее расширение под свою задачу? Пишите — отвечу.
      </p>
      <a id="contact-telegram" className="btn brass contact-main" href={telegram} target="_blank" rel="noopener noreferrer" onClick={close}>
        <Send size={18} /> Написать в Telegram <span className="handle">@{DEVELOPER.telegram}</span>
      </a>
      <a id="contact-repo" className="btn contact-repo" href={DEVELOPER.repo} target="_blank" rel="noopener noreferrer" onClick={close}>
        <GitBranch size={17} /> Исходный код и предложения на GitHub
      </a>
      <a id="contact-boosty" className="btn contact-repo" href={DEVELOPER.boosty} target="_blank" rel="noopener noreferrer" onClick={close}>
        <Heart size={17} /> Поддержать на Boosty
      </a>
    </div>
  );
}
