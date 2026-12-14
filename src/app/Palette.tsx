// Быстрый переход по Ctrl+K: книги, ссылки, шкафы и действия.
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { Archive, Bookmark, Download, FolderPlus, Moon, PanelRight, Plus, Wind } from 'lucide-react';
import { titleOf } from '../lib/model';
import { exportLibrary, go, newBook, openLink, reveal, sectionName, setDesk, toggleTheme } from './actions';
import { S, useStore } from './store';
import { Favicon } from './ui';

export function Palette() {
  const open = useStore((s) => s.palette);
  const lib = useStore((s) => s.lib);
  const close = () => S().set({ palette: false });
  const run = (action: () => void) => () => {
    close();
    action();
  };
  return (
    <Dialog.Root open={open} onOpenChange={(value) => S().set({ palette: value })}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="palette" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Быстрый переход</Dialog.Title>
          <Command
            label="Быстрый переход"
            loop
            filter={(value, search) => {
              const text = value.toLowerCase();
              return search.toLowerCase().split(/\s+/).every((word) => text.includes(word)) ? 1 : 0;
            }}
          >
            <Command.Input placeholder="Книга, ссылка, шкаф или действие…" />
            <Command.List>
              <Command.Empty>Ничего не нашлось</Command.Empty>
              <Command.Group heading="Действия">
                <Command.Item value="действие новая книга" onSelect={run(() => newBook())}>
                  <Plus size={16} /> Новая книга
                </Command.Item>
                <Command.Item value="действие новый шкаф раздел" onSelect={run(() => S().set({ dialog: { kind: 'section' } }))}>
                  <FolderPlus size={16} /> Новый шкаф
                </Command.Item>
                <Command.Item value="действие стол открытые вкладки" onSelect={run(() => setDesk(true))}>
                  <PanelRight size={16} /> Открыть стол с вкладками
                </Command.Item>
                <Command.Item value="действие закладки" onSelect={run(() => go('pinned'))}>
                  <Bookmark size={16} /> Закладки
                </Command.Item>
                <Command.Item value="действие пылятся старые" onSelect={run(() => go('dusty'))}>
                  <Wind size={16} /> Пылятся
                </Command.Item>
                <Command.Item value="действие списанные корзина удалённые" onSelect={run(() => go('trash'))}>
                  <Archive size={16} /> Списанные
                </Command.Item>
                <Command.Item value="действие тема день ночь" onSelect={run(toggleTheme)}>
                  <Moon size={16} /> Сменить зал: день / ночь
                </Command.Item>
                <Command.Item value="действие скачать копию экспорт" onSelect={run(exportLibrary)}>
                  <Download size={16} /> Скачать копию библиотеки
                </Command.Item>
              </Command.Group>
              <Command.Group heading="Шкафы">
                {lib.sections.map((s) => (
                  <Command.Item key={s.id} value={`шкаф ${s.name} ${s.id}`} onSelect={run(() => go(s.id))}>
                    <span className="cmd-emoji">{s.icon}</span> {s.name}
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Книги">
                {lib.groups.map((b) => (
                  <Command.Item key={b.id} value={`книга ${titleOf(b)} ${b.note} ${b.id}`} onSelect={run(() => reveal(b.id))}>
                    <span className="cmd-cover" style={{ background: b.color }} />
                    <span className="cmd-title">{titleOf(b)}</span>
                    <span className="cmd-sub">{sectionName(lib, b.sectionId)}</span>
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Ссылки">
                {lib.groups.flatMap((b) =>
                  b.links.map((l) => (
                    <Command.Item key={l.id} value={`ссылка ${l.title} ${l.url} ${l.note} ${l.id}`} onSelect={run(() => openLink(b.id, l))}>
                      <Favicon url={l.url} />
                      <span className="cmd-title">{l.title}</span>
                      <span className="cmd-sub">{titleOf(b)}</span>
                    </Command.Item>
                  )),
                )}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
