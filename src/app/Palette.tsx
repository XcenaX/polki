// Быстрый переход по Ctrl+K: книги, ссылки, шкафы и действия.
// Ищем сами и показываем ограниченное число строк: в библиотеке могут быть десятки тысяч ссылок.
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { Archive, Download, FolderPlus, Moon, PanelRight, Plus, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { t, type Key } from '../lib/i18n';
import { linkCount, sectionTitle, titleOf, type Book, type Link } from '../lib/model';
import { exportLibrary, go, newBook, openLink, reveal, sectionName, setDesk, toggleTheme } from './actions';
import { S, useStore } from './store';
import { Favicon, matcher } from './ui';

const BOOK_LIMIT = 40;
const LINK_LIMIT = 60;

// Подпись — ключ словаря: текст берётся при рендере, на языке интерфейса.
const ACTIONS: { key: string; label: Key; icon: LucideIcon; run: () => void }[] = [
  { key: 'действие новая книга', label: 'palette.newBook', icon: Plus, run: () => newBook() },
  { key: 'действие новый шкаф раздел', label: 'palette.newCase', icon: FolderPlus, run: () => S().set({ dialog: { kind: 'section' } }) },
  { key: 'действие стол открытые вкладки', label: 'palette.openDesk', icon: PanelRight, run: () => setDesk(true) },
  { key: 'действие архив корзина удалённые списанные', label: 'palette.archive', icon: Archive, run: () => go('trash') },
  { key: 'действие тема день ночь', label: 'palette.theme', icon: Moon, run: toggleTheme },
  { key: 'действие скачать копию экспорт', label: 'palette.export', icon: Download, run: exportLibrary },
];

export function Palette() {
  const open = useStore((s) => s.palette);
  return (
    <Dialog.Root open={open} onOpenChange={(value) => S().set({ palette: value })}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="palette" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">{t('palette.title')}</Dialog.Title>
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

  const actions = ACTIONS.filter((a) => !match.active || match(`${a.key} ${t(a.label)}`));
  const sections = lib.sections.filter((s) => !match.active || match(`${t('palette.kwCase')} ${sectionTitle(s)}`));
  const books: Book[] = [];
  const links: [Book, Link][] = [];
  if (match.active) {
    for (const b of lib.groups) {
      if (books.length < BOOK_LIMIT && match(`${t('palette.kwBook')} ${titleOf(b)} ${b.note}`)) books.push(b);
      for (const l of b.links) {
        if (links.length >= LINK_LIMIT) break;
        if (match(`${l.title} ${l.url} ${l.note}`)) links.push([b, l]);
      }
      if (books.length >= BOOK_LIMIT && links.length >= LINK_LIMIT) break;
    }
  } else books.push(...lib.groups.slice(0, 12));

  return (
    <Command label={t('palette.title')} loop shouldFilter={false}>
      <Command.Input placeholder={t('palette.placeholder')} value={search} onValueChange={setSearch} />
      <Command.List>
        <Command.Empty>{t('palette.notFound')}</Command.Empty>
        {actions.length > 0 && (
          <Command.Group heading={t('palette.actions')}>
            {actions.map((a) => (
              <Command.Item key={a.key} value={a.key} onSelect={run(a.run)}>
                <a.icon size={16} /> {t(a.label)}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {sections.length > 0 && (
          <Command.Group heading={t('palette.cases')}>
            {sections.map((s) => (
              <Command.Item key={s.id} value={`шкаф ${s.id}`} onSelect={run(() => go(s.id))}>
                <span className="cmd-emoji">{s.icon}</span> {sectionTitle(s)}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {books.length > 0 && (
          <Command.Group heading={t(match.active ? 'palette.books' : 'palette.booksIdle')}>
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
          <Command.Group heading={t('palette.links')}>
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
          <p className="cmd-hint">{t('palette.searchAcross', linkCount(lib.groups))}</p>
        )}
      </Command.List>
    </Command>
  );
}
