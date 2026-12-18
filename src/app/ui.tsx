import type { LucideIcon } from 'lucide-react';
import { useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { locale, plural as pluralWord, t } from '../lib/i18n';
import { DAY, EMOJIS, type Swatch } from '../lib/model';

// Поиск в списках: каждое слово запроса должно встретиться, без «размытых» совпадений.
export const wordsFilter = (value: string, search: string) => {
  const text = value.toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word)) ? 1 : 0;
};

// То же, но для своего поиска: все слова запроса должны встретиться в тексте.
export function matcher(search: string) {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const match = (text: string) => { const t = text.toLowerCase(); return words.every((w) => t.includes(w)); };
  return Object.assign(match, { active: words.length > 0 });
}

export const cls = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export const faviconUrl = (url: string) =>
  chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`);

export function Favicon({ url }: { url: string }) {
  return <img className="fav" src={faviconUrl(url)} alt="" width={16} height={16} loading="lazy" draggable={false} />;
}

// Формы слова для обоих языков: ru — [1, 2–4, 5+], en — [1, много]. Слово выбирается при вызове.
type Forms = { ru: [string, string, string]; en: [string, string] };
export const BOOKS: Forms = { ru: ['книга', 'книги', 'книг'], en: ['book', 'books'] };
export const LINKS: Forms = { ru: ['ссылка', 'ссылки', 'ссылок'], en: ['link', 'links'] };
export const TABS: Forms = { ru: ['вкладка', 'вкладки', 'вкладок'], en: ['tab', 'tabs'] };
export const SECTIONS: Forms = { ru: ['шкаф', 'шкафа', 'шкафов'], en: ['bookcase', 'bookcases'] };
const DAYS: Forms = { ru: ['день', 'дня', 'дней'], en: ['day', 'days'] };
const MONTHS: Forms = { ru: ['месяц', 'месяца', 'месяцев'], en: ['month', 'months'] };

// «3 книги» / «3 books» на текущем языке.
export function plural(n: number, forms: Forms) {
  return `${n} ${pluralWord(n, forms.ru, forms.en)}`;
}

export function formatDate(ms: number) {
  const date = new Date(ms);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date
    .toLocaleDateString(locale(), sameYear ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' })
    .replace(/\s?г\.$/, '');
}

// «45 дней», «3 месяца» — сколько прошло.
export function duration(ms: number) {
  const days = Math.max(1, Math.floor((Date.now() - ms) / DAY));
  return days < 60 ? plural(days, DAYS) : plural(Math.floor(days / 30), MONTHS);
}

export function agoPhrase(ms: number) {
  const days = Math.floor((Date.now() - ms) / DAY);
  if (days < 1) return t('ui.today');
  if (days < 2) return t('ui.yesterday');
  return t('ui.ago', { d: duration(ms) });
}

// Кнопки внутри перетаскиваемых блоков не должны начинать перетаскивание.
const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

export function IconButton({ icon: Icon, label, onClick, className, size = 16, pressed, id }: {
  icon: LucideIcon;
  label: string;
  onClick?: (e: MouseEvent) => void;
  className?: string;
  size?: number;
  pressed?: boolean;
  id?: string;
}) {
  return (
    <button
      type="button"
      id={id}
      className={cls('icon-btn', className)}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      onPointerDown={stop}
      onKeyDown={stop}
    >
      <Icon size={size} aria-hidden />
    </button>
  );
}

export function InlineEdit({ value, placeholder, onDone }: {
  value: string;
  placeholder: string;
  onDone: (value: string | null) => void;
}) {
  const [text, setText] = useState(value);
  const done = useRef(false);
  const finish = (result: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(result);
  };
  return (
    <input
      className="inline-edit"
      autoFocus
      value={text}
      placeholder={placeholder}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') finish(text.trim());
        if (e.key === 'Escape') finish(null);
      }}
      onBlur={() => finish(text.trim())}
      onPointerDown={stop}
      onClick={stop}
    />
  );
}

export function Swatches({ options, value, onChange, label, variant }: {
  options: Swatch[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  variant?: 'covers';
}) {
  return (
    <div className={cls('swatches', variant)} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="swatch"
          style={{ '--c': o.value } as CSSProperties}
          title={o.name}
          aria-label={o.name}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        />
      ))}
    </div>
  );
}

export function EmojiGrid({ value, onChange, color }: { value: string; onChange: (value: string) => void; color: string }) {
  return (
    <div className="emoji-grid" role="group" aria-label={t('ui.icon')} style={{ '--c': color } as CSSProperties}>
      {EMOJIS.map((e) => (
        <button key={e} type="button" className="emoji" aria-pressed={e === value} onClick={() => onChange(e)}>
          {e}
        </button>
      ))}
    </div>
  );
}
