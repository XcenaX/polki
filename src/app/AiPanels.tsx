// Интерфейс ИИ-раскладки: окно настроек модели, окно предложенной раскладки и полоса работы.
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronDown, ChevronRight, Download, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MODELS } from '../lib/ai/engine';
import type { Plan } from '../lib/ai/plan';
import { autoName, makeLink, type Book } from '../lib/model';
import { applyPlan, deleteModel, downloadModel, setAiSuggest, sortInbox } from './ai';
import { useStore, type AiPlanSource } from './store';
import { cls, Favicon, LINKS, plural, SECTIONS } from './ui';

export function Meter({ value }: { value: number }) {
  return (
    <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <span style={{ width: `${Math.max(3, value * 100)}%` }} />
    </div>
  );
}

export function AiForm({ close }: { close: () => void }) {
  const ai = useStore((s) => s.ai);
  const model = MODELS[ai.model];
  const downloading = ai.progress !== null;
  return (
    <div className="form ai-form">
      <Dialog.Title>Умная раскладка</Dialog.Title>
      <p className="muted">
        Небольшая модель понимает, о чём каждая вкладка, и раскладывает их по шкафам и книгам. Она работает прямо в браузере: вкладки
        никуда не отправляются. Модель скачивается один раз и дальше работает без интернета.
      </p>

      {downloading ? (
        <div className="ai-progress" id="ai-progress">
          <span>Скачиваю модель… {Math.round((ai.progress ?? 0) * 100)}%</span>
          <Meter value={ai.progress ?? 0} />
        </div>
      ) : ai.ready ? (
        <>
          <p id="ai-status" className="ai-status ok">Модель скачана и готова ({model.size} МБ).</p>
          <button
            type="button"
            id="ai-sort-inbox"
            className="btn brass"
            disabled={Boolean(ai.busy)}
            onClick={() => {
              close();
              sortInbox();
            }}
          >
            <Sparkles size={17} /> Разложить «Неразобранное»
          </button>
          <label className="check">
            <input id="ai-suggest" type="checkbox" checked={ai.suggest} onChange={(e) => setAiSuggest(e.target.checked)} />
            Подсказывать книгу, когда сохраняете вкладку
          </label>
          <button type="button" id="ai-delete" className="btn ghost ai-delete" onClick={() => void deleteModel()}>
            <Trash2 size={16} /> Удалить модель ({model.size} МБ)
          </button>
        </>
      ) : (
        <>
          {ai.error && <p className="ai-status error">Не получилось: {ai.error}</p>}
          <button type="button" id="ai-download" className="btn brass" onClick={() => void downloadModel()}>
            <Download size={17} /> Скачать модель ({model.size} МБ)
          </button>
        </>
      )}
    </div>
  );
}

// Полоса внизу, пока модель качается или раскладывает.
export function AiBusy() {
  const ai = useStore((s) => s.ai);
  const dialog = useStore((s) => s.dialog);
  if (dialog?.kind === 'ai') return null;
  if (ai.progress === null && !ai.busy) return null;
  return (
    <div className="ai-busy" role="status" id="ai-busy">
      <Sparkles size={17} aria-hidden />
      <span>{ai.progress !== null ? `Скачиваю модель… ${Math.round(ai.progress * 100)}%` : ai.busy}</span>
      {ai.progress !== null && <Meter value={ai.progress} />}
    </div>
  );
}

export function AiPlanForm({ plan, source, items, close }: {
  plan: Plan;
  source: AiPlanSource;
  items: Record<string, { title: string; url: string }>;
  close: () => void;
}) {
  const lib = useStore((s) => s.lib);
  const [names, setNames] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (key: string) =>
    setSkip((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const total = useMemo(() => plan.shelves.reduce((n, s) => n + s.books.reduce((m, b) => m + b.items.length, 0), 0), [plan]);
  const fresh = plan.shelves.filter((s) => !s.sectionId).length;
  const autoTitle = (ids: string[]) => autoName({ links: ids.map((id) => makeLink(items[id].url, items[id].title)) } as Book);
  useEffect(() => setOpen(null), [plan]);

  return (
    <div className="form ai-plan">
      <Dialog.Title>Предложенная раскладка</Dialog.Title>
      <p className="muted">
        {plural(total, LINKS)} → {plural(plan.shelves.length, SECTIONS)}{fresh ? `, из них новых: ${fresh}` : ''}. Поправьте названия, снимите галочку с
        лишнего — и нажмите «Разложить». Потом всё можно перетащить или отменить.
      </p>
      <div className="plan-list">
        {plan.shelves.map((shelf) => {
          const off = skip.has(shelf.key);
          return (
            <section key={shelf.key} className={cls('plan-shelf', off && 'off')} style={{ ['--c' as string]: shelf.color }}>
              <header>
                <input type="checkbox" aria-label={`Взять шкаф ${shelf.name}`} checked={!off} onChange={() => toggle(shelf.key)} />
                <span className="plan-icon">{shelf.icon}</span>
                {shelf.sectionId ? (
                  <strong className="plan-name">{lib.sections.find((s) => s.id === shelf.sectionId)?.name ?? shelf.name}</strong>
                ) : (
                  <input
                    className="plan-name"
                    aria-label="Название шкафа"
                    value={names[shelf.key] ?? shelf.name}
                    onChange={(e) => setNames({ ...names, [shelf.key]: e.target.value })}
                  />
                )}
                <span className={cls('plan-badge', !shelf.sectionId && 'new')}>{shelf.sectionId ? 'есть' : 'новый'}</span>
              </header>
              <ul>
                {shelf.books.map((book) => {
                  const bookOff = off || skip.has(book.key);
                  const existing = book.bookId ? lib.groups.find((g) => g.id === book.bookId) : undefined;
                  const expanded = open === book.key;
                  return (
                    <li key={book.key} className={cls('plan-book', bookOff && 'off')}>
                      <div className="plan-book-row">
                        <input type="checkbox" aria-label="Взять книгу" disabled={off} checked={!bookOff} onChange={() => toggle(book.key)} />
                        <button type="button" className="plan-expand" aria-label={expanded ? 'Свернуть' : 'Показать ссылки'} onClick={() => setOpen(expanded ? null : book.key)}>
                          {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                        {existing ? (
                          <span className="plan-book-name">в книгу «{existing.name || autoName(existing)}»</span>
                        ) : (
                          <input
                            className="plan-book-name"
                            aria-label="Название книги"
                            placeholder={autoTitle(book.items)}
                            value={names[book.key] ?? book.name}
                            onChange={(e) => setNames({ ...names, [book.key]: e.target.value })}
                          />
                        )}
                        <span className="plan-count">{book.items.length}</span>
                      </div>
                      {expanded && (
                        <ul className="plan-links">
                          {book.items.map((id) => (
                            <li key={id}>
                              <Favicon url={items[id].url} />
                              <span>{items[id].title || items[id].url}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {plan.rest.length > 0 && (
        <p className="muted plan-rest">
          Для {plural(plan.rest.length, LINKS)} уверенного места не нашлось — {source === 'tabs' ? 'они лягут' : 'останутся'} в «Неразобранном».
        </p>
      )}
      <div className="actions-row">
        <button type="button" id="ai-apply" className="btn brass" onClick={() => applyPlan({ plan, names, skip }, source, items)}>
          <Sparkles size={16} /> Разложить
        </button>
        <button type="button" className="btn" onClick={close}>
          Отмена
        </button>
      </div>
    </div>
  );
}
