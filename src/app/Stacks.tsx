// Зал библиотеки: шкафы (разделы) с полками, на полках книги, в книгах оглавление.
import { useDndContext, useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import * as Menu from '@radix-ui/react-dropdown-menu';
import {
  Archive, Bookmark, BookOpen, ChevronDown, ChevronRight, Ellipsis, ExternalLink, Pencil, Plus, RotateCcw,
  Sparkles, Trash2, Wind, X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  host, isDusty, lastActivity, linkCount, titleOf, type Book, type Link, type Section,
} from '../lib/model';
import {
  dustOff, emptyTrash, go, newBook, openBook, openLink, pinBook, purge, removeBook, removeLink, renameBook,
  restore, sectionName, targetBook, toggleSection,
} from './actions';
import { did, parse, safeRect, safeVertical } from './dnd';
import { S, useStore } from './store';
import { agoPhrase, BOOKS, cls, duration, Favicon, formatDate, IconButton, InlineEdit, LINKS, plural } from './ui';

function matchLinks(book: Book, q: string): Link[] | null {
  if (!q) return book.links;
  const has = (...texts: string[]) => texts.some((t) => t && t.toLowerCase().includes(q));
  if (has(titleOf(book), book.note)) return book.links;
  const links = book.links.filter((l) => has(l.title, l.url, l.note));
  return links.length ? links : null;
}

export function Stacks() {
  const lib = useStore((s) => s.lib);
  const view = useStore((s) => s.view);
  const query = useStore((s) => s.query);
  const { active } = useDndContext();
  const movingCases = Boolean(active && parse(active.id).kind === 'case');
  const q = query.trim().toLowerCase();
  if (view === 'trash' && !q) return <TrashView />;

  const now = Date.now();
  const filtered = Boolean(q) || view === 'pinned' || view === 'dusty';
  const special = view === 'all' || view === 'pinned' || view === 'dusty';
  const cases = [];
  for (const section of lib.sections) {
    if (!q && !special && section.id !== view) continue;
    const own = lib.groups.filter((g) => g.sectionId === section.id);
    let books = own;
    if (!q && view === 'pinned') books = books.filter((b) => b.pinned);
    if (!q && view === 'dusty') books = books.filter((b) => isDusty(b, now));
    const items = books
      .map((book) => ({ book, links: matchLinks(book, q) }))
      .filter((x): x is { book: Book; links: Link[] } => Boolean(x.links));
    if (filtered && !items.length) continue;
    cases.push({ section, own, items });
  }

  if (!cases.length) {
    if (q) return <Empty icon="🔍" title="Ничего не нашлось" text="Попробуйте другое слово — ищу по названиям, адресам и заметкам." />;
    if (view === 'pinned') return <Empty icon="🔖" title="Закладок пока нет" text="Нажмите на ленточку на обложке книги или перетащите книгу на «Закладки» в каталоге." />;
    if (view === 'dusty') return <Empty icon="✨" title="Пыли нет" text="Сюда попадут книги, которые не открывали больше 30 дней." />;
    return <Empty icon="📚" title="Библиотека пуста" text="Откройте «Стол» и расставьте вкладки по полкам." />;
  }

  const movable = view === 'all' && !q;
  return (
    <SortableContext items={cases.map((c) => did('case', c.section.id))} strategy={safeVertical}>
      {cases.map(({ section, own, items }) => (
        <Case key={section.id} section={section} own={own} items={items} movable={movable} slot={!filtered} folded={movingCases} />
      ))}
    </SortableContext>
  );
}

function Empty({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="empty">
      <span className="big" aria-hidden>{icon}</span>
      <strong>{title}</strong>
      <span>{text}</span>
    </div>
  );
}

function Case({ section, own, items, movable, slot, folded }: {
  folded: boolean;
  section: Section;
  own: Book[];
  items: { book: Book; links: Link[] }[];
  movable: boolean;
  slot: boolean;
}) {
  const view = useStore((s) => s.view);
  const query = useStore((s) => s.query);
  const sortable = useSortable({ id: did('case', section.id), data: { kind: 'case', section }, disabled: !movable });
  const collapsed = folded || (section.collapsed && !query.trim());
  const style = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
    '--c': section.color,
  } as CSSProperties;
  return (
    <section ref={sortable.setNodeRef} style={style} className={cls('case', collapsed && 'collapsed', sortable.isDragging && 'ghost')} data-case={section.id}>
      <div className="case-head">
        <IconButton
          icon={collapsed ? ChevronRight : ChevronDown}
          label={collapsed ? 'Развернуть шкаф' : 'Свернуть шкаф'}
          className="fold"
          size={18}
          onClick={() => toggleSection(section.id)}
        />
        <div
          className={cls('plaque', movable && 'movable')}
          title={movable ? 'Потяните табличку, чтобы переставить шкаф' : undefined}
          {...sortable.attributes}
          {...sortable.listeners}
        >
          <span className="emoji-chip">{section.icon}</span>
          <h2 onClick={() => view !== section.id && go(section.id)}>{section.name}</h2>
        </div>
        <span className="case-meta">
          {plural(own.length, BOOKS)} · {plural(linkCount(own), LINKS)}
        </span>
        <span className="spacer" />
        <IconButton icon={Pencil} label="Изменить шкаф" className="quiet" onClick={() => S().set({ dialog: { kind: 'section', sectionId: section.id } })} />
        <button type="button" className="btn ghost small" onClick={() => newBook(section.id)}>
          <Plus size={16} /> Книга
        </button>
      </div>
      {!collapsed && (
        <div className="shelf">
          <SortableContext items={items.map((x) => did('book', x.book.id))} strategy={safeRect}>
            <div className="shelf-grid">
              {items.map(({ book, links }) => (
                <BookCard key={book.id} book={book} links={links} />
              ))}
              {slot && <NewBookSlot section={section} />}
            </div>
          </SortableContext>
        </div>
      )}
    </section>
  );
}

function NewBookSlot({ section }: { section: Section }) {
  const drop = useDroppable({ id: did('new', section.id) });
  const { active } = useDndContext();
  const hot = drop.isOver && active && parse(active.id).kind !== 'case';
  return (
    <button ref={drop.setNodeRef} type="button" className={cls('book-slot', hot && 'drop-target')} onClick={() => newBook(section.id)}>
      <Plus size={26} />
      <strong>Новая книга</strong>
      <small>или перетащите сюда вкладку, ссылку или книгу</small>
    </button>
  );
}

function BookCard({ book, links }: { book: Book; links: Link[] }) {
  const target = useStore((s) => s.target);
  const deskOpen = useStore((s) => s.deskOpen);
  const flash = useStore((s) => s.flash);
  const query = useStore((s) => s.query);
  const [editing, setEditing] = useState(false);
  const sortable = useSortable({ id: did('book', book.id), data: { kind: 'book', book }, disabled: editing });
  const drop = useDroppable({ id: did('pages', book.id), data: { kind: 'pages', bookId: book.id } });
  const { active, over } = useDndContext();
  const carrying = active && ['link', 'tab'].includes(parse(active.id).kind);
  const overHere = carrying && over && (over.id === did('pages', book.id) || over.data.current?.bookId === book.id);
  const node = useRef<HTMLElement | null>(null);
  const { setNodeRef } = sortable;
  const setDropRef = drop.setNodeRef;
  const ref = useCallback(
    (el: HTMLElement | null) => {
      node.current = el;
      setNodeRef(el);
      setDropRef(el);
    },
    [setNodeRef, setDropRef],
  );

  useEffect(() => {
    if (flash !== book.id || !node.current) return;
    node.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const timer = setTimeout(() => S().set({ flash: '' }), 1800);
    return () => clearTimeout(timer);
  }, [flash, book.id]);

  const dusty = isDusty(book);
  const style = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
    '--cover': book.color,
  } as CSSProperties;

  return (
    <article
      ref={ref}
      style={style}
      data-book={book.id}
      className={cls(
        'book',
        book.pinned && 'pinned',
        dusty && 'dusty',
        !book.links.length && 'is-empty',
        sortable.isDragging && 'ghost',
        overHere && 'drop-target',
        deskOpen && target === book.id && 'targeted',
        flash === book.id && 'flash',
      )}
    >
      {book.pinned && <span className="ribbon" aria-hidden />}
      <header className="cover" {...sortable.attributes} {...sortable.listeners}>
        {editing ? (
          <InlineEdit
            value={book.name}
            placeholder="Название книги"
            onDone={(value) => {
              setEditing(false);
              if (value !== null && value !== book.name) renameBook(book.id, value);
            }}
          />
        ) : (
          <h3 className={cls('title', !book.name && 'auto')} title="Нажмите, чтобы переименовать" onClick={() => setEditing(true)}>
            {titleOf(book)}
          </h3>
        )}
        <div className="cover-meta">
          {query.trim() && links.length !== book.links.length
            ? `найдено ${links.length} из ${book.links.length}`
            : plural(book.links.length, LINKS)}
        </div>
        <div className="cover-actions">
          <IconButton
            icon={Bookmark}
            label={book.pinned ? 'Убрать закладку' : 'Заложить закладку'}
            pressed={book.pinned}
            className={cls('pin-btn', book.pinned && 'on')}
            onClick={() => pinBook(book.id, !book.pinned)}
          />
          <IconButton icon={ExternalLink} label="Открыть все" onClick={() => openBook(book)} />
          <BookMenu book={book} dusty={dusty} />
        </div>
      </header>

      {book.note && <p className="book-note">{book.note}</p>}

      <SortableContext items={links.map((l) => did('link', l.id))} strategy={safeVertical}>
        <ol className="toc">
          {links.map((link) => (
            <Entry key={link.id} book={book} link={link} />
          ))}
          {!book.links.length && (
            <li className="toc-empty">
              Чистые страницы.
              <br />
              Перетащите сюда вкладку со стола.
            </li>
          )}
        </ol>
      </SortableContext>

      <footer className="book-foot">
        {dusty ? (
          <span className="dust" title="Давно не открывали">
            <Wind size={13} /> пылится {duration(lastActivity(book))}
          </span>
        ) : (
          <span>с {formatDate(book.created)}</span>
        )}
        <button type="button" className="add-slot" onClick={() => targetBook(book.id)} onPointerDown={(e) => e.stopPropagation()}>
          <Plus size={13} /> Со стола
        </button>
      </footer>
    </article>
  );
}

function BookMenu({ book, dusty }: { book: Book; dusty: boolean }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <button type="button" className="icon-btn" title="Ещё" aria-label="Ещё" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <Ellipsis size={16} aria-hidden />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu" align="end" sideOffset={6} onCloseAutoFocus={(e) => e.preventDefault()}>
          <Menu.Item className="menu-item" onSelect={() => openBook(book)}>
            <BookOpen size={15} /> Открыть все вкладки
          </Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => targetBook(book.id)}>
            <Plus size={15} /> Добавить вкладки со стола
          </Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => pinBook(book.id, !book.pinned)}>
            <Bookmark size={15} /> {book.pinned ? 'Убрать закладку' : 'Заложить закладку'}
          </Menu.Item>
          {dusty && (
            <Menu.Item className="menu-item" onSelect={() => dustOff(book.id)}>
              <Sparkles size={15} /> Сдуть пыль
            </Menu.Item>
          )}
          <Menu.Item className="menu-item" onSelect={() => S().set({ dialog: { kind: 'book', bookId: book.id } })}>
            <Pencil size={15} /> Обложка, раздел, заметка…
          </Menu.Item>
          <Menu.Separator className="menu-sep" />
          <Menu.Item className="menu-item danger" onSelect={() => removeBook(book.id)}>
            <Archive size={15} /> Списать книгу
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Entry({ book, link }: { book: Book; link: Link }) {
  const sortable = useSortable({ id: did('link', link.id), data: { kind: 'link', link, bookId: book.id } });
  const { active, over } = useDndContext();
  const kind = active ? parse(active.id).kind : null;
  const foreign = kind === 'tab' || (kind === 'link' && active?.data.current?.bookId !== book.id);
  const insert = foreign && over?.id === did('link', link.id);
  const style = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition };
  const open = (background: boolean) => openLink(book.id, link, background);
  return (
    <li
      ref={sortable.setNodeRef}
      style={style}
      className={cls('entry', sortable.isDragging && 'ghost', insert && 'insert')}
      {...sortable.attributes}
      {...sortable.listeners}
    >
      <div className="line">
        <Favicon url={link.url} />
        <a
          href={link.url}
          draggable={false}
          title={`${link.title}\n${link.url}`}
          onClick={(e) => {
            e.preventDefault();
            open(e.ctrlKey || e.metaKey || e.shiftKey);
          }}
          onAuxClick={(e) => {
            if (e.button !== 1) return;
            e.preventDefault();
            open(true);
          }}
        >
          {link.title}
        </a>
        <span className="leader" aria-hidden />
        <span className="host">{host(link.url)}</span>
      </div>
      {link.note && <div className="entry-note">{link.note}</div>}
      <span className="entry-actions">
        <IconButton icon={Pencil} label="Название и заметка" size={14} onClick={() => S().set({ dialog: { kind: 'link', bookId: book.id, linkId: link.id } })} />
        <IconButton icon={X} label="Убрать ссылку" size={15} className="danger" onClick={() => removeLink(book.id, link.id)} />
      </span>
    </li>
  );
}

function TrashView() {
  const lib = useStore((s) => s.lib);
  if (!lib.trash.length) {
    return <Empty icon="🗃️" title="Списанных нет" text="Удалённые книги и ссылки лежат здесь 30 дней — их можно вернуть на полку." />;
  }
  return (
    <div className="trash">
      <div className="trash-bar">
        <p>Списанное хранится 30 дней, потом исчезает само.</p>
        <button type="button" className="btn danger" onClick={emptyTrash}>
          <Trash2 size={16} /> Очистить
        </button>
      </div>
      <ul className="trash-list">
        {lib.trash.map((item) => (
          <li key={item.id} className="trash-item" style={{ '--cover': item.book?.color ?? '#6b5a48' } as CSSProperties}>
            {item.book ? <span className="mini-book" aria-hidden /> : <Favicon url={item.link?.url ?? ''} />}
            <div className="trash-text">
              <strong>{item.book ? titleOf(item.book) : item.link?.title}</strong>
              <small>
                {item.book
                  ? `${plural(item.book.links.length, LINKS)} · из шкафа «${sectionName(lib, item.book.sectionId) || 'удалён'}»`
                  : `из книги «${item.bookName ?? ''}»`}
                {' · списано '}
                {agoPhrase(item.deletedAt)}
              </small>
            </div>
            <button type="button" className="btn small" onClick={() => restore(item.id)}>
              <RotateCcw size={15} /> Вернуть
            </button>
            <IconButton icon={X} label="Удалить навсегда" className="danger" onClick={() => purge(item.id)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
