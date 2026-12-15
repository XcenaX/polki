// Список «куда поставить» с поиском: недавние книги, все книги по шкафам и «новая книга» в любом шкафу.
// Общий для окна на странице библиотеки и для окна кнопки на панели Chrome.
// Ищем сами и ограничиваем число строк: книг может быть больше тысячи.
import { Command } from 'cmdk';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { titleOf, type Book, type Library } from '../lib/model';
import { LINKS, matcher, plural } from './ui';

const BROWSE_LIMIT = 300;
const FOUND_LIMIT = 80;

export function BookChooser({ lib, recent, urls, onChoose, autoFocus = true }: {
  lib: Library;
  recent: string[];
  urls: Set<string>;
  onChoose: (bookId: string, sectionId: string) => void;
  autoFocus?: boolean;
}) {
  const [search, setSearch] = useState('');
  const match = matcher(search);
  const shelf = (id: string) => lib.sections.find((s) => s.id === id)?.name ?? '';
  const recentBooks = match.active ? [] : recent.map((id) => lib.groups.find((g) => g.id === id)).filter((b): b is Book => Boolean(b)).slice(0, 3);

  let budget = match.active ? FOUND_LIMIT : BROWSE_LIMIT;
  const shelves = lib.sections.map((s) => {
    const books: Book[] = [];
    for (const g of lib.groups) {
      if (budget <= 0) break;
      if (g.sectionId !== s.id) continue;
      if (match.active && !match(`книга ${titleOf(g)} ${g.note} ${s.name}`)) continue;
      books.push(g);
      budget--;
    }
    return { section: s, books };
  });
  const newShelves = lib.sections.filter((s) => !match.active || match(`новая книга ${s.name}`));

  const item = (prefix: string) => (book: Book) => {
    const has = urls.size > 0 && [...urls].every((u) => book.links.some((l) => l.url === u));
    return (
      <Command.Item key={prefix + book.id} value={`${prefix} ${book.id}`} onSelect={() => onChoose(book.id, book.sectionId)}>
        <span className="cmd-cover" style={{ background: book.color }} />
        <span className="cmd-title">{titleOf(book)}</span>
        <span className="cmd-sub">{has ? 'уже есть' : prefix === 'недавняя' ? shelf(book.sectionId) : plural(book.links.length, LINKS)}</span>
      </Command.Item>
    );
  };

  return (
    <Command label="Куда поставить" loop shouldFilter={false}>
      <div className="cmd-search">
        <Search size={17} aria-hidden />
        <Command.Input autoFocus={autoFocus} placeholder="Книга или шкаф…" value={search} onValueChange={setSearch} />
      </div>
      <Command.List>
        <Command.Empty>Ничего не нашлось</Command.Empty>
        {recentBooks.length > 0 && <Command.Group heading="Недавние">{recentBooks.map(item('недавняя'))}</Command.Group>}
        {shelves.map(({ section, books }) =>
          books.length ? (
            <Command.Group key={section.id} className="shelf-group" heading={`${section.icon}  ${section.name}`}>
              {books.map(item('книга'))}
            </Command.Group>
          ) : null,
        )}
        {budget <= 0 && <p className="cmd-hint">Показаны не все книги — уточните поиск</p>}
        {newShelves.length > 0 && (
          <Command.Group heading="Новая книга">
            {newShelves.map((s) => (
              <Command.Item key={s.id} value={`новая книга ${s.id}`} onSelect={() => onChoose('', s.id)}>
                <Plus size={16} />
                <span className="cmd-title">Новая книга в шкафу «{s.name}»</span>
                <span className="cmd-sub">{s.icon}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
    </Command>
  );
}
