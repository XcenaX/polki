// Список «куда поставить» с поиском: недавние книги, все книги по шкафам и «новая книга» в любом шкафу.
// Общий для окна на странице библиотеки и для окна кнопки на панели Chrome.
import { Command } from 'cmdk';
import { Plus, Search } from 'lucide-react';
import { titleOf, type Book, type Library } from '../lib/model';
import { LINKS, plural, wordsFilter } from './ui';

export function BookChooser({ lib, recent, urls, onChoose, autoFocus = true }: {
  lib: Library;
  recent: string[];
  urls: Set<string>;
  onChoose: (bookId: string, sectionId: string) => void;
  autoFocus?: boolean;
}) {
  const shelf = (id: string) => lib.sections.find((s) => s.id === id)?.name ?? '';
  const recentBooks = recent.map((id) => lib.groups.find((g) => g.id === id)).filter((b): b is Book => Boolean(b)).slice(0, 3);
  const item = (prefix: string) => (book: Book) => {
    const has = urls.size > 0 && [...urls].every((u) => book.links.some((l) => l.url === u));
    return (
      <Command.Item
        key={prefix + book.id}
        value={`${prefix} ${titleOf(book)} ${book.note} ${shelf(book.sectionId)} ${book.id}`}
        onSelect={() => onChoose(book.id, book.sectionId)}
      >
        <span className="cmd-cover" style={{ background: book.color }} />
        <span className="cmd-title">{titleOf(book)}</span>
        <span className="cmd-sub">{has ? 'уже есть' : prefix === 'недавняя' ? shelf(book.sectionId) : plural(book.links.length, LINKS)}</span>
      </Command.Item>
    );
  };
  return (
    <Command label="Куда поставить" loop filter={wordsFilter}>
      <div className="cmd-search">
        <Search size={17} aria-hidden />
        <Command.Input autoFocus={autoFocus} placeholder="Книга или шкаф…" />
      </div>
      <Command.List>
        <Command.Empty>Ничего не нашлось</Command.Empty>
        {recentBooks.length > 0 && <Command.Group heading="Недавние">{recentBooks.map(item('недавняя'))}</Command.Group>}
        {lib.sections.map((s) => {
          const books = lib.groups.filter((g) => g.sectionId === s.id);
          return books.length ? (
            <Command.Group key={s.id} className="shelf-group" heading={`${s.icon}  ${s.name}`}>
              {books.map(item('книга'))}
            </Command.Group>
          ) : null;
        })}
        <Command.Group heading="Новая книга">
          {lib.sections.map((s) => (
            <Command.Item key={s.id} value={`новая книга ${s.name} ${s.id}`} onSelect={() => onChoose('', s.id)}>
              <Plus size={16} />
              <span className="cmd-title">Новая книга в шкафу «{s.name}»</span>
              <span className="cmd-sub">{s.icon}</span>
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
    </Command>
  );
}
