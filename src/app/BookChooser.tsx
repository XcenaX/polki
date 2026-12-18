// Список «куда поставить» с поиском: недавние книги, все книги по шкафам и «новая книга» в любом шкафу.
// Общий для окна на странице библиотеки и для окна кнопки на панели Chrome.
// Ищем сами и ограничиваем число строк: книг может быть больше тысячи.
import { Command } from 'cmdk';
import { Plus, Search, Sparkles } from 'lucide-react';
import type { Suggestion } from '../lib/ai/suggest';
import { useEffect, useState } from 'react';
import { sectionTitle, titleOf, type Book, type Library } from '../lib/model';
import { t } from '../lib/i18n';
import { matcher } from './ui';

const BROWSE_LIMIT = 300;
const FOUND_LIMIT = 80;

export interface NewShelf {
  name: string;
  icon: string;
  color: string;
}

export function BookChooser({ lib, recent, urls, onChoose, autoFocus = true, suggestions = [], onCreate }: {
  lib: Library;
  recent: string[];
  urls: Set<string>;
  onChoose: (bookId: string, sectionId: string) => void;
  autoFocus?: boolean;
  suggestions?: Suggestion[]; // куда советует ИИ
  onCreate?: (shelf: NewShelf) => void; // ИИ предложил новый шкаф
}) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const match = matcher(search);
  const shelf = (id: string) => {
    const section = lib.sections.find((s) => s.id === id);
    return section ? sectionTitle(section) : '';
  };
  const hints = match.active ? [] : suggestions.filter((s) => s.kind !== 'new' || onCreate);
  const hintValue = (h: Suggestion) => (h.kind === 'book' ? `ии книга ${h.bookId}` : h.kind === 'shelf' ? `ии шкаф ${h.sectionId}` : `ии новый ${h.name}`);
  const firstHint = hints[0] ? hintValue(hints[0]) : '';
  // Совет приходит с задержкой: как только он есть, Enter должен принимать именно его.
  useEffect(() => {
    if (firstHint) setSelected(firstHint);
  }, [firstHint]);
  const recentBooks = match.active ? [] : recent.map((id) => lib.groups.find((g) => g.id === id)).filter((b): b is Book => Boolean(b)).slice(0, 3);

  let budget = match.active ? FOUND_LIMIT : BROWSE_LIMIT;
  const shelves = lib.sections.map((s) => {
    const books: Book[] = [];
    for (const g of lib.groups) {
      if (budget <= 0) break;
      if (g.sectionId !== s.id) continue;
      if (match.active && !match(`${t('chooser.kwBook')} ${titleOf(g)} ${g.note} ${sectionTitle(s)}`)) continue;
      books.push(g);
      budget--;
    }
    return { section: s, books };
  });
  const newShelves = lib.sections.filter((s) => !match.active || match(`${t('chooser.kwNewBook')} ${sectionTitle(s)}`));

  const item = (prefix: string) => (book: Book) => {
    const has = urls.size > 0 && [...urls].every((u) => book.links.some((l) => l.url === u));
    return (
      <Command.Item key={prefix + book.id} value={`${prefix} ${book.id}`} onSelect={() => onChoose(book.id, book.sectionId)}>
        <span className="cmd-cover" style={{ background: book.color }} />
        <span className="cmd-title">{titleOf(book)}</span>
        <span className="cmd-sub">{has ? t('chooser.alreadyThere') : prefix === 'недавняя' ? shelf(book.sectionId) : t('stacks.nLinks', book.links.length)}</span>
      </Command.Item>
    );
  };

  return (
    <Command label={t('chooser.label')} loop shouldFilter={false} value={selected} onValueChange={setSelected}>
      <div className="cmd-search">
        <Search size={17} aria-hidden />
        <Command.Input autoFocus={autoFocus} placeholder={t('chooser.placeholder')} value={search} onValueChange={setSearch} />
      </div>
      <Command.List>
        <Command.Empty>{t('chooser.notFound')}</Command.Empty>
        {hints.length > 0 && (
          <Command.Group heading={t('chooser.aiHint')} className="ai-hint">
            {hints.map((h) => {
              if (h.kind === 'book') {
                const book = lib.groups.find((g) => g.id === h.bookId);
                if (!book) return null;
                return (
                  <Command.Item key={'ии-' + h.bookId} value={hintValue(h)} data-kind="book" onSelect={() => onChoose(h.bookId, h.sectionId)}>
                    <Sparkles size={16} className="ai-spark" />
                    <span className="cmd-title">{t('chooser.intoBook', { name: titleOf(book) })}</span>
                    <span className="cmd-sub">{shelf(h.sectionId)}</span>
                  </Command.Item>
                );
              }
              if (h.kind === 'shelf') {
                return (
                  <Command.Item key={'ии-' + h.sectionId} value={hintValue(h)} data-kind="shelf" onSelect={() => onChoose('', h.sectionId)}>
                    <Sparkles size={16} className="ai-spark" />
                    <span className="cmd-title">{t('chooser.newBookIn', { name: shelf(h.sectionId) })}</span>
                    <span className="cmd-sub">{lib.sections.find((s) => s.id === h.sectionId)?.icon}</span>
                  </Command.Item>
                );
              }
              return (
                <Command.Item key={'ии-' + h.name} value={hintValue(h)} data-kind="new" onSelect={() => onCreate?.(h)}>
                  <Sparkles size={16} className="ai-spark" />
                  <span className="cmd-title">{t('chooser.createCase', { name: `${h.icon} ${h.name}` })}</span>
                  <span className="cmd-sub">{t('chooser.new')}</span>
                </Command.Item>
              );
            })}
          </Command.Group>
        )}
        {recentBooks.length > 0 && <Command.Group heading={t('chooser.recent')}>{recentBooks.map(item('недавняя'))}</Command.Group>}
        {shelves.map(({ section, books }) =>
          books.length ? (
            <Command.Group key={section.id} className="shelf-group" heading={`${section.icon}  ${sectionTitle(section)}`}>
              {books.map(item('книга'))}
            </Command.Group>
          ) : null,
        )}
        {budget <= 0 && <p className="cmd-hint">{t('chooser.notAll')}</p>}
        {newShelves.length > 0 && (
          <Command.Group heading={t('chooser.newBook')}>
            {newShelves.map((s) => (
              <Command.Item key={s.id} value={`новая книга ${s.id}`} onSelect={() => onChoose('', s.id)}>
                <Plus size={16} />
                <span className="cmd-title">{t('chooser.newBookIn', { name: sectionTitle(s) })}</span>
                <span className="cmd-sub">{s.icon}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
    </Command>
  );
}
