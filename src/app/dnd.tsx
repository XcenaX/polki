// Перетаскивание всего: шкафов (в каталоге и в зале), книг, ссылок и листков со стола.
import {
  closestCenter, DndContext, DragOverlay, KeyboardSensor, MeasuringStrategy, PointerSensor, pointerWithin, useSensor, useSensors,
  type Active, type CollisionDetection, type DragEndEvent, type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  rectSortingStrategy, sortableKeyboardCoordinates, verticalListSortingStrategy, type SortingStrategy,
} from '@dnd-kit/sortable';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { sectionTitle, titleOf, type Book, type Link, type Section } from '../lib/model';
import {
  addTabs, bookToSection, findLink, linkToNewBook, moveBook, moveLink, moveSection, removeBook, removeLink, type TabInfo,
} from './actions';
import { resetDrag, useDrag } from './dragState';
import { S } from './store';
import { Favicon, LINKS, plural } from './ui';

export type Kind = 'book' | 'link' | 'tab' | 'pages' | 'new' | 'drawer' | 'case' | 'view';

export const did = (kind: Kind, id: string | number) => `${kind}:${id}`;
export function parse(raw: UniqueIdentifier) {
  const text = String(raw);
  const at = text.indexOf(':');
  return { kind: text.slice(0, at) as Kind, id: text.slice(at + 1) };
}

// Куда что можно бросить.
const ACCEPTS: Partial<Record<Kind, Kind[]>> = {
  book: ['book', 'new', 'drawer', 'view'],
  link: ['link', 'pages', 'new', 'drawer', 'view'],
  tab: ['link', 'pages', 'new', 'drawer'],
  drawer: ['drawer'],
  case: ['case'],
};
// Чем меньше, тем точнее цель: ссылка внутри книги важнее самой книги.
const PRIORITY: Record<Kind, number> = { link: 0, book: 0, drawer: 0, case: 0, view: 0, new: 1, pages: 2, tab: 9 };

const collision: CollisionDetection = (args) => {
  const kind = parse(args.active.id).kind;
  const allowed = ACCEPTS[kind] ?? [];
  const containers = args.droppableContainers.filter((c) => allowed.includes(parse(c.id).kind));
  const hits = pointerWithin({ ...args, droppableContainers: containers });
  if (hits.length) return [...hits].sort((a, b) => PRIORITY[parse(a.id).kind] - PRIORITY[parse(b.id).kind]);
  if (kind === 'book' || kind === 'drawer' || kind === 'case') {
    return closestCenter({ ...args, droppableContainers: containers.filter((c) => parse(c.id).kind === kind) });
  }
  return [];
};

// Списки сдвигаются, только когда и тащимое, и цель — в этом же списке.
export const safeRect: SortingStrategy = (args) =>
  args.activeIndex < 0 || args.overIndex < 0 ? null : rectSortingStrategy(args);
export const safeVertical: SortingStrategy = (args) =>
  args.activeIndex < 0 || args.overIndex < 0 ? null : verticalListSortingStrategy(args);

function handleDrop({ active, over }: DragEndEvent) {
  if (!over || active.id === over.id) return;
  const a = parse(active.id);
  const o = parse(over.id);
  const lib = S().lib;
  switch (a.kind) {
    case 'link':
      if (o.kind === 'link') {
        const to = findLink(lib, o.id);
        if (to) moveLink(a.id, to.book.id, o.id);
      } else if (o.kind === 'pages') moveLink(a.id, o.id);
      else if (o.kind === 'new' || o.kind === 'drawer') linkToNewBook(a.id, o.id);
      else if (o.kind === 'view') {
        const at = findLink(lib, a.id);
        if (at) removeLink(at.book.id, a.id);
      }
      break;
    case 'tab': {
      const tab = active.data.current?.tab as TabInfo;
      if (o.kind === 'link') {
        const to = findLink(lib, o.id);
        if (to) addTabs([tab], to.book.id, o.id);
      } else if (o.kind === 'pages') addTabs([tab], o.id);
      else if (o.kind === 'new' || o.kind === 'drawer') addTabs([tab], '', undefined, o.id);
      break;
    }
    case 'book':
      if (o.kind === 'book') moveBook(a.id, o.id);
      else if (o.kind === 'new' || o.kind === 'drawer') bookToSection(a.id, o.id);
      else if (o.kind === 'view') removeBook(a.id);
      break;
    case 'drawer':
    case 'case':
      if (o.kind === a.kind) moveSection(a.id, o.id);
      break;
  }
}

export function DndProvider({ children }: { children: ReactNode }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );
  const [active, setActive] = useState<Active | null>(null);
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging } }}
      autoScroll={{ threshold: { x: 0, y: 0.08 }, acceleration: 6 }}
      onDragStart={(e) => {
        setActive(e.active);
        useDrag.setState({ kind: parse(e.active.id).kind, sourceBook: (e.active.data.current?.bookId as string) ?? null });
      }}
      onDragOver={({ over }) => {
        const bookId = (over?.data.current?.bookId as string | undefined) ?? null;
        useDrag.setState({ overId: over ? String(over.id) : null, overBook: bookId });
      }}
      onDragCancel={() => {
        setActive(null);
        resetDrag();
      }}
      onDragEnd={(e) => {
        setActive(null);
        resetDrag();
        handleDrop(e);
      }}
    >
      {children}
      <DragOverlay dropAnimation={{ duration: 160, easing: 'ease-out' }}>
        {active ? <Preview data={active.data.current} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function Preview({ data }: { data: Record<string, unknown> | undefined }) {
  if (!data) return null;
  if (data.kind === 'book') {
    const book = data.book as Book;
    return (
      <div className="book preview" style={{ '--cover': book.color } as CSSProperties}>
        <header className="cover">
          <h3 className="title">{titleOf(book)}</h3>
          <div className="cover-meta">{plural(book.links.length, LINKS)}</div>
        </header>
      </div>
    );
  }
  if (data.kind === 'link' || data.kind === 'tab') {
    const item = (data.link ?? data.tab) as Link | TabInfo;
    return (
      <div className="drag-chip">
        <Favicon url={item.url} />
        <span>{item.title}</span>
      </div>
    );
  }
  const section = data.section as Section;
  return (
    <div className="drag-chip">
      <span>{section.icon}</span>
      <span>{sectionTitle(section)}</span>
    </div>
  );
}
