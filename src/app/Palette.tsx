// Быстрый переход по Ctrl+K: книги, ссылки, шкафы и действия.
// Ищем сами и показываем ограниченное число строк: в библиотеке могут быть десятки тысяч ссылок.
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { Archive, Download, FolderPlus, Moon, PanelRight, Plus, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { linkCount, titleOf, type Book, type Link } from '../lib/model';
import { exportLibrary, go, newBook, openLink, reveal, sectionName, setDesk, toggleTheme } from './actions';
import { S, useStore } from './store';
import { Favicon, LINKS, matcher, plural } from './ui';

const BOOK_LIMIT = 40;
const LINK_LIMIT = 60;

const ACTIONS: { key: string; label: string; icon: LucideIcon; run: () => void }[] = [
  { key: 'действие новая книга', label: 'Новая книга', icon: Plus, run: () => newBook() },
  { key: 'действие новый шкаф раздел', label: 'Новый шкаф', icon: FolderPlus, run: () => S().set({ dialog: { kind: 'section' } }) },
  { key: 'действие стол открытые вкладки', label: 'Открыть стол с вкладками', icon: PanelRight, run: () => setDesk(true) },
  { key: 'действие архив корзина удалённые списанные', label: 'Архив', icon: Archive, run: () => go('trash') },
  { key: 'действие тема день ночь', label: 'Сменить зал: день / ночь', icon: Moon, run: toggleTheme },
  { key: 'действие скачать копию экспорт', label: 'Скачать копию библиотеки', icon: Download, run: exportLibrary },
];

export function Palette() {
  const open = useStore((s) => s.palette);
  return (
    <Dialog.Root open={open} onOpenChange={(value) => S().set({ palette: value })}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="palette" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Быстрый переход</Dialog.Title>
          {open && <Search />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Search() {
  const lib = useStore((s) => s.lib);
  const [search, setSearch] = useState('');
  const match = matcher(search);
  const run = (action: () => void) => () => {
    S().set({ palette: false });
    action();
  };

  const actions = ACTIONS.filter((a) => !match.active || match(a.key));
  const sections = lib.sections.filter((s) => !match.active || match(`шкаф ${s.name}`));
  const books: Book[] = [];
  const links: [Book, Link][] = [];
  if (match.active) {
    for (const b of lib.groups) {
      if (books.length < BOOK_LIMIT && match(`книга ${titleOf(b)} ${b.note}`)) books.push(b);
      for (const l of b.links) {
        if (links.length >= LINK_LIMIT) break;
        if (match(`${l.title} ${l.url} ${l.note}`)) links.push([b, l]);
      }
      if (books.length >= BOOK_LIMIT && links.length >= LINK_LIMIT) break;
    }
  } else books.push(...lib.groups.slice(0, 12));

  return (
    <Command label="Быстрый переход" loop shouldFilter={false}>
      <Command.Input placeholder="Книга, ссылка, шкаф или действие…" value={search} onValueChange={setSearch} />
      <Command.List>
        <Command.Empty>Ничего не нашлось</Command.Empty>
        {actions.length > 0 && (
          <Command.Group heading="Действия">
            {actions.map((a) => (
              <Command.Item key={a.key} value={a.key} onSelect={run(a.run)}>
                <a.icon size={16} /> {a.label}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {sections.length > 0 && (
          <Command.Group heading="Шкафы">
            {sections.map((s) => (
              <Command.Item key={s.id} value={`шкаф ${s.id}`} onSelect={run(() => go(s.id))}>
                <span className="cmd-emoji">{s.icon}</span> {s.name}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {books.length > 0 && (
          <Command.Group heading={match.active ? 'Книги' : 'Книги — начните печатать, чтобы искать'}>
            {books.map((b) => (
              <Command.Item key={b.id} value={`книга ${b.id}`} onSelect={run(() => reveal(b.id))}>
                <span className="cmd-cover" style={{ background: b.color }} />
                <span className="cmd-title">{titleOf(b)}</span>
                <span className="cmd-sub">{sectionName(lib, b.sectionId)}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {links.length > 0 && (
          <Command.Group heading="Ссылки">
            {links.map(([b, l]) => (
              <Command.Item key={l.id} value={`ссылка ${l.id}`} onSelect={run(() => openLink(b.id, l))}>
                <Favicon url={l.url} />
                <span className="cmd-title">{l.title}</span>
                <span className="cmd-sub">{titleOf(b)}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {!match.active && (
          <p className="cmd-hint">Поиск по {plural(linkCount(lib.groups), LINKS)} — начните печатать</p>
        )}
      </Command.List>
    </Command>
  );
}
