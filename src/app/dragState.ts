// Что сейчас тащат и над чем — отдельный маленький стор.
// Компоненты подписываются на «касается ли это меня» (true/false), поэтому при движении мыши
// перерисовываются только книга и строка под курсором, а не вся библиотека.
import { create } from 'zustand';
import type { Kind } from './dnd';

interface DragState {
  kind: Kind | null;
  sourceBook: string | null; // книга, из которой тащат ссылку
  overId: string | null;
  overBook: string | null; // книга под курсором (её страницы или ссылка в ней)
}

export const useDrag = create<DragState>()(() => ({ kind: null, sourceBook: null, overId: null, overBook: null }));

export const resetDrag = () => useDrag.setState({ kind: null, sourceBook: null, overId: null, overBook: null });

// Несёт ли пользователь ссылку или вкладку, которую можно положить в эту книгу.
export const carryingInto = (s: DragState, bookId: string) => (s.kind === 'link' || s.kind === 'tab') && s.overBook === bookId;

// Вставка перед этой строкой из другой книги или со стола.
export const insertingBefore = (s: DragState, linkDid: string, bookId: string) =>
  s.overId === linkDid && (s.kind === 'tab' || (s.kind === 'link' && s.sourceBook !== bookId));
