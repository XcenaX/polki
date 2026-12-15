// Зал библиотеки: шкафы (разделы) с полками, на полках книги, в книгах оглавление.
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import * as Menu from '@radix-ui/react-dropdown-menu';
import {
  Archive, Sparkles, Bookmark, BookOpen, ChevronDown, ChevronRight, Ellipsis, ExternalLink, Pencil, Plus, RotateCcw,
  Trash2, X,
} from 'lucide-react';
import { SettingsView } from './Settings';
import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  host, INBOX, linkCount, titleOf, type Book, type Link, type Section,
} from '../lib/model';
import {
  askDeleteSection, emptyTrash, go, newBook, openBook, openLink, pickTabs, pinBook, purge, removeBook, removeLink, renameBook,
  restore, sectionName, toggleSection,
} from './actions';
import { did, safeRect, safeVertical } from './dnd';
import { carryingInto, insertingBefore, useDrag } from './dragState';
import { useNearViewport } from './near';
import { S, useStore } from './store';
import { agoPhrase, BOOKS, cls, Favicon, formatDate, IconButton, InlineEdit, LINKS, plural } from './ui';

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
  // Поиск догоняет ввод: печатать можно без задержек даже в огромной библиотеке.
  const query = useDeferredValue(useStore((s) => s.query));
  const movingCases = useDrag((s) => s.kind === 'case');
  const q = query.trim().toLowerCase();
  if (view === 'trash' && !q) return <TrashView />;
  if (view === 'settings' && !q) return <SettingsView />;

  const filtered = Boolean(q);
  const cases = [];
  for (const section of lib.sections) {
    if (!q && view !== 'all' && section.id !== view) continue;
    const own = lib.groups.filter((g) => g.sectionId === section.id);
    const items = own
      .map((book) => ({ book, links: matchLinks(book, q) }))
      .filter((x): x is { book: Book; links: Link[] } => Boolean(x.links));
    if (filtered && !items.length) continue;
    cases.push({ section, own, items });
  }

  if (!cases.length) {
    if (q) return <Empty icon="🔍" title="Ничего не нашлось" text="Попробуйте другое слово — ищу по названиям, адресам и заметкам." />;
    return <Empty icon="📚" title="Библиотека пуста" text="Откройте «Стол» и расставьте вкладки по полкам." />;
  }

  const movable = view === 'all' && !q;
  return (
    <SortableContext items={cases.map((c) => did('case', c.section.id))} strategy={safeVertical}>
      {cases.map(({ section, own, items }, index) => (
        <Case key={section.id} section={section} own={own} items={items} movable={movable} slot={!filtered} folded={movingCases} eager={index < 2} />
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

// Высоты полок, которые уже видели, — чтобы заглушка не прыгала.
const shelfHeights = new Map<string, number>();

function Case({ section, own, items, movable, slot, folded, eager }: {
  folded: boolean;
  eager: boolean;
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
  // Шкафы далеко за краем экрана не рисуются: вместо полки — заглушка той же высоты.
  const [nearRef, near] = useNearViewport(eager);
  const flashHere = useStore((s) => Boolean(s.flash) && s.lib.groups.find((g) => g.id === s.flash)?.sectionId === section.id);
  const live = near || flashHere;
  const shelf = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (live && shelf.current) shelfHeights.set(section.id, shelf.current.offsetHeight);
  });
  const { setNodeRef: setCaseRef } = sortable;
  const caseRef = useCallback((el: HTMLElement | null) => {
    setCaseRef(el);
    nearRef(el);
  }, [setCaseRef, nearRef]);
  const estimate = Math.ceil((items.length + (slot ? 1 : 0)) / 3) * 348 + 70;
  const style = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
    '--c': section.color,
  } as CSSProperties;
  return (
    <section ref={caseRef} style={style} className={cls('case', collapsed && 'collapsed', sortable.isDragging && 'ghost')} data-case={section.id}>
      <div className="case-head">
        <div
          className={cls('plaque', movable && 'movable')}
          title={(collapsed ? 'Нажмите, чтобы развернуть шкаф' : 'Нажмите, чтобы свернуть шкаф') + (movable ? ' · потяните, чтобы переставить' : '')}
          {...sortable.attributes}
          {...sortable.listeners}
          aria-expanded={!collapsed}
          onClick={() => !folded && toggleSection(section.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') toggleSection(section.id);
            sortable.listeners?.onKeyDown?.(e);
          }}
        >
          <span className="emoji-chip">{section.icon}</span>
          <h2>{section.name}</h2>
          <ChevronDown className="plaque-caret" size={17} aria-hidden />
        </div>
        <span className="case-meta">
          {plural(own.length, BOOKS)} · {plural(linkCount(own), LINKS)}
        </span>
        <span className="spacer" />
        <button type="button" className="btn ghost small" onClick={() => newBook(section.id)}>
          <Plus size={16} /> Книга
        </button>
        <CaseMenu section={section} collapsed={collapsed} single={view === section.id} />
      </div>
      {!collapsed && !live && <div className="shelf shelf-placeholder" style={{ height: shelfHeights.get(section.id) ?? estimate }} />}
      {!collapsed && live && (
        <div className="shelf" ref={shelf}>
          <SortableContext items={items.map((x) => did('book', x.book.id))} strategy={safeRect}>
            <div className="shelf-grid">
              {items.map(({ book, links }, index) => (
                <BookCard key={book.id} book={book} links={links} eager={index < 9} />
              ))}
              {slot && <NewBookSlot section={section} />}
            </div>
          </SortableContext>
        </div>
      )}
    </section>
  );
}

function CaseMenu({ section, collapsed, single }: { section: Section; collapsed: boolean; single: boolean }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <button type="button" className="icon-btn case-menu" title="Действия со шкафом" aria-label="Действия со шкафом">
          <Ellipsis size={18} aria-hidden />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu" align="end" sideOffset={6} onCloseAutoFocus={(e) => e.preventDefault()}>
          <Menu.Item className="menu-item" onSelect={() => S().set({ dialog: { kind: 'section', sectionId: section.id } })}>
            <Pencil size={15} /> Название, значок, цвет…
          </Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => newBook(section.id)}>
            <Plus size={15} /> Новая книга
          </Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => toggleSection(section.id)}>
            {collapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />} {collapsed ? 'Развернуть' : 'Свернуть'}
          </Menu.Item>
          {!single && (
            <Menu.Item className="menu-item" onSelect={() => go(section.id)}>
              <BookOpen size={15} /> Показать только этот шкаф
            </Menu.Item>
          )}
          {section.id === INBOX && (
            <Menu.Item id="ai-sort-menu" className="menu-item" onSelect={() => (S().ai.ready ? void import('./ai').then((m) => m.sortInbox()) : S().set({ dialog: { kind: 'ai' } }))}>
              <Sparkles size={15} /> Разложить по полкам с ИИ
            </Menu.Item>
          )}
          {section.id !== INBOX && (
            <>
              <Menu.Separator className="menu-sep" />
              <Menu.Item className="menu-item danger" onSelect={() => askDeleteSection(section.id)}>
                <Trash2 size={15} /> Убрать шкаф…
              </Menu.Item>
            </>
          )}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

function NewBookSlot({ section }: { section: Section }) {
  const drop = useDroppable({ id: did('new', section.id) });
  const notCase = useDrag((s) => s.kind !== 'case');
  const hot = drop.isOver && notCase;
  return (
    <button ref={drop.setNodeRef} type="button" className={cls('book-slot', hot && 'drop-target')} onClick={() => newBook(section.id)}>
      <Plus size={26} />
      <strong>Новая книга</strong>
      <small>или перетащите сюда вкладку, ссылку или книгу</small>
    </button>
  );
}

const BookCard = memo(function BookCard({ book, links, eager }: { book: Book; links: Link[]; eager: boolean }) {
  const flash = useStore((s) => s.flash === book.id);
  const searching = useStore((s) => Boolean(s.query.trim()));
  const [editing, setEditing] = useState(false);
  const sortable = useSortable({ id: did('book', book.id), data: { kind: 'book', book }, disabled: editing });
  const drop = useDroppable({ id: did('pages', book.id), data: { kind: 'pages', bookId: book.id } });
  const overHere = useDrag((s) => carryingInto(s, book.id));
  // Оглавление рисуем только у книг рядом с экраном: на полке может стоять сотня книг.
  const [nearRef, near] = useNearViewport(eager);
  const node = useRef<HTMLElement | null>(null);
  const { setNodeRef } = sortable;
  const setDropRef = drop.setNodeRef;
  const ref = useCallback(
    (el: HTMLElement | null) => {
      node.current = el;
      setNodeRef(el);
      setDropRef(el);
      nearRef(el);
    },
    [setNodeRef, setDropRef, nearRef],
  );

  useEffect(() => {
    if (!flash || !node.current) return;
    node.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const timer = setTimeout(() => S().set({ flash: '' }), 1800);
    return () => clearTimeout(timer);
  }, [flash]);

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
        !book.links.length && 'is-empty',
        sortable.isDragging && 'ghost',
        overHere && 'drop-target',
        flash && 'flash',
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
          {searching && links.length !== book.links.length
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
          <BookMenu book={book} />
        </div>
      </header>

      {book.note && <p className="book-note">{book.note}</p>}

      <SortableContext items={links.map((l) => did('link', l.id))} strategy={safeVertical}>
        <ol className="toc">
          {(near || flash) && links.map((link) => (
            <Entry key={link.id} bookId={book.id} link={link} />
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
        <span>с {formatDate(book.created)}</span>
        <button type="button" className="add-slot" onClick={() => pickTabs(book.id)} onPointerDown={(e) => e.stopPropagation()}>
          <Plus size={13} /> Добавить вкладку
        </button>
      </footer>
    </article>
  );
});

function BookMenu({ book }: { book: Book }) {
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
          <Menu.Item className="menu-item" onSelect={() => pickTabs(book.id)}>
            <Plus size={15} /> Добавить открытые вкладки
          </Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => pinBook(book.id, !book.pinned)}>
            <Bookmark size={15} /> {book.pinned ? 'Убрать закладку' : 'Заложить закладку'}
          </Menu.Item>
          <Menu.Item className="menu-item" onSelect={() => S().set({ dialog: { kind: 'book', bookId: book.id } })}>
            <Pencil size={15} /> Обложка, раздел, заметка…
          </Menu.Item>
          <Menu.Separator className="menu-sep" />
          <Menu.Item className="menu-item danger" onSelect={() => removeBook(book.id)}>
            <Archive size={15} /> Убрать в архив
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

const Entry = memo(function Entry({ bookId, link }: { bookId: string; link: Link }) {
  const linkDid = did('link', link.id);
  const sortable = useSortable({ id: linkDid, data: { kind: 'link', link, bookId } });
  const insert = useDrag((s) => insertingBefore(s, linkDid, bookId));
  const style = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition };
  const open = (background: boolean) => openLink(bookId, link, background);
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
        <IconButton icon={Pencil} label="Название и заметка" size={14} onClick={() => S().set({ dialog: { kind: 'link', bookId, linkId: link.id } })} />
        <IconButton icon={X} label="Убрать ссылку" size={15} className="danger" onClick={() => removeLink(bookId, link.id)} />
      </span>
    </li>
  );
});

function TrashView() {
  const lib = useStore((s) => s.lib);
  if (!lib.trash.length) {
    return <Empty icon="🗃️" title="Архив пуст" text="Сюда попадают убранные книги и ссылки. Они хранятся 30 дней, их можно вернуть на полку. Перетащите книгу или ссылку на «Архив» в каталоге, чтобы убрать её." />;
  }
  return (
    <div className="trash">
      <div className="trash-bar">
        <p>Архив хранится 30 дней, потом очищается сам.</p>
        <button type="button" className="btn danger" onClick={emptyTrash}>
          <Trash2 size={16} /> Очистить архив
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
                {' · убрано '}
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
