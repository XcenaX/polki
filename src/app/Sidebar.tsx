import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Archive, Library, Pencil, Plus, Settings, type LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { linkCount, type Section } from '../lib/model';
import { go } from './actions';
import { did, safeVertical } from './dnd';
import { useBackup } from './Backup';
import { useDrag } from './dragState';
import { S, useStore } from './store';
import { backupWarn } from './Settings';
import { cls, IconButton } from './ui';

export function Sidebar() {
  const lib = useStore((s) => s.lib);
  const view = useStore((s) => s.view);
  const warn = backupWarn(useBackup());
  return (
    <nav className="catalog" aria-label="Каталог">
      <div className="brand">
        <img src="icons/128.png" alt="" />
        <strong>Полки</strong>
      </div>

      <ul className="views">
        <ViewItem id="all" icon={Library} label="Вся библиотека" count={linkCount(lib.groups)} active={view === 'all'} />
        <ViewItem id="trash" icon={Archive} label="Архив" count={lib.trash.length} active={view === 'trash'} droppable />
        <ViewItem id="settings" icon={Settings} label="Настройки" active={view === 'settings'} dot={warn ? 'Резервные копии выключены или давно не делались' : undefined} />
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

      <button type="button" id="contacts" className="view-item dev-contacts" onClick={() => S().set({ dialog: { kind: 'contacts' } })}>
        <img src="icons/telegram.svg" alt="" />
        <span className="label">Обратная связь</span>
      </button>
    </nav>
  );
}

function ViewItem({ id, icon: Icon, label, count, active, droppable, dot }: {
  id: string;
  icon: LucideIcon;
  label: string;
  count?: number;
  dot?: string;
  active: boolean;
  droppable?: boolean;
}) {
  const drop = useDroppable({ id: did('view', id), disabled: !droppable });
  const archivable = useDrag((s) => s.kind === 'book' || s.kind === 'link');
  const hot = drop.isOver && archivable;
  return (
    <li
      ref={drop.setNodeRef}
      id={`view-${id}`}
      className={cls('view-item', active && 'active', hot && 'drop-target')}
      role="button"
      tabIndex={0}
      aria-current={active ? 'page' : undefined}
      onClick={() => go(id)}
      onKeyDown={(e) => e.key === 'Enter' && go(id)}
    >
      <Icon size={18} aria-hidden />
      <span className="label">{label}</span>
      {count !== undefined && <span className="count">{count}</span>}
      {dot && <span className="view-dot" title={dot} aria-label={dot} />}
    </li>
  );
}

function Drawer({ section, count, open }: { section: Section; count: number; open: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: did('drawer', section.id),
    data: { kind: 'drawer', section },
  });
  const carrying = useDrag((s) => s.kind !== null && s.kind !== 'drawer');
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
