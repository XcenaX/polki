import { useDndContext, useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Archive, Bookmark, Download, Library, Moon, Pencil, Plus, Sun, Upload, Wind, type LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { isDusty, linkCount, type Section } from '../lib/model';
import { exportLibrary, go, toggleTheme } from './actions';
import { did, parse, safeVertical } from './dnd';
import { S, useStore } from './store';
import { cls, IconButton } from './ui';

export function Sidebar() {
  const lib = useStore((s) => s.lib);
  const view = useStore((s) => s.view);
  const theme = useStore((s) => s.theme);
  const now = Date.now();
  return (
    <nav className="catalog" aria-label="Каталог">
      <div className="brand">
        <img src="icons/128.png" alt="" />
        <div>
          <strong>Полки</strong>
          <small>домашняя библиотека вкладок</small>
        </div>
      </div>

      <ul className="views">
        <ViewItem id="all" icon={Library} label="Вся библиотека" count={linkCount(lib.groups)} active={view === 'all'} />
        <ViewItem id="pinned" icon={Bookmark} label="Закладки" count={lib.groups.filter((g) => g.pinned).length} active={view === 'pinned'} droppable />
        <ViewItem id="dusty" icon={Wind} label="Пылятся" count={lib.groups.filter((g) => isDusty(g, now)).length} active={view === 'dusty'} />
        <ViewItem id="trash" icon={Archive} label="Списанные" count={lib.trash.length} active={view === 'trash'} />
      </ul>

      <div className="catalog-label">
        <span>Каталог</span>
        <IconButton id="add-section" icon={Plus} label="Новый шкаф" onClick={() => S().set({ dialog: { kind: 'section' } })} />
      </div>
      <SortableContext items={lib.sections.map((s) => did('drawer', s.id))} strategy={safeVertical}>
        <ul className="drawers">
          {lib.sections.map((s) => (
            <Drawer key={s.id} section={s} count={linkCount(lib.groups.filter((g) => g.sectionId === s.id))} open={view === s.id} />
          ))}
        </ul>
      </SortableContext>

      <div className="tools">
        <button type="button" id="import" className="tool" onClick={() => S().set({ dialog: { kind: 'import' } })}>
          <Upload size={17} /> Импорт
        </button>
        <button type="button" id="export" className="tool" onClick={exportLibrary}>
          <Download size={17} /> Скачать копию
        </button>
        <button type="button" id="theme" className="tool" onClick={toggleTheme}>
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          {theme === 'dark' ? 'Дневной зал' : 'Ночной зал'}
        </button>
      </div>
    </nav>
  );
}

function ViewItem({ id, icon: Icon, label, count, active, droppable }: {
  id: string;
  icon: LucideIcon;
  label: string;
  count: number;
  active: boolean;
  droppable?: boolean;
}) {
  const drop = useDroppable({ id: did('view', id), disabled: !droppable });
  const { active: dragging } = useDndContext();
  const hot = drop.isOver && dragging && parse(dragging.id).kind === 'book';
  return (
    <li
      ref={drop.setNodeRef}
      className={cls('view-item', active && 'active', hot && 'drop-target')}
      role="button"
      tabIndex={0}
      aria-current={active ? 'page' : undefined}
      onClick={() => go(id)}
      onKeyDown={(e) => e.key === 'Enter' && go(id)}
    >
      <Icon size={18} aria-hidden />
      <span className="label">{label}</span>
      <span className="count">{count}</span>
    </li>
  );
}

function Drawer({ section, count, open }: { section: Section; count: number; open: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: did('drawer', section.id),
    data: { kind: 'drawer', section },
  });
  const { active } = useDndContext();
  const carrying = active && parse(active.id).kind !== 'drawer';
  const style = { transform: CSS.Translate.toString(transform), transition, '--c': section.color } as CSSProperties;
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cls('drawer', open && 'open', isDragging && 'ghost', isOver && carrying && 'drop-target')}
      title={section.name}
      {...attributes}
      {...listeners}
      onClick={() => go(section.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') go(section.id);
        listeners?.onKeyDown?.(e);
      }}
    >
      <span className="drawer-label">
        <span className="d-emoji">{section.icon}</span>
        <span className="name">{section.name}</span>
      </span>
      <span className="knob" title={`Ссылок: ${count}`}>{count}</span>
      <IconButton
        icon={Pencil}
        label="Изменить шкаф"
        className="drawer-edit"
        size={14}
        onClick={(e) => {
          e.stopPropagation();
          S().set({ dialog: { kind: 'section', sectionId: section.id } });
        }}
      />
    </li>
  );
}
