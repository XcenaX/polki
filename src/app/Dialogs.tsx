import * as Dialog from '@radix-ui/react-dialog';
import { FileUp } from 'lucide-react';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { COVERS, INBOX, isSafeUrl, SECTION_COLORS } from '../lib/model';
import {
  askDeleteSection, currentSection, deleteSection, importText, removeBook, restoreFile, saveBook, saveLink, saveSection,
} from './actions';
import { S, useStore, type DialogState } from './store';
import { AiForm, AiPlanForm } from './AiPanels';
import { BackupForm } from './Backup';
import { ContactsCard } from './Contacts';
import { PickTabsForm, PlaceForm } from './Pickers';
import { BOOKS, EmojiGrid, LINKS, plural, Swatches } from './ui';

export function Dialogs() {
  const dialog = useStore((s) => s.dialog);
  const close = () => S().set({ dialog: null });
  return (
    <Dialog.Root open={Boolean(dialog)} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={dialog?.kind === 'ai-plan' ? 'dialog wide' : 'dialog'} aria-describedby={undefined}>
          {dialog && <Body key={JSON.stringify({ ...dialog, action: undefined })} dialog={dialog} close={close} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Body({ dialog, close }: { dialog: DialogState; close: () => void }) {
  switch (dialog.kind) {
    case 'book':
      return <BookForm bookId={dialog.bookId} sectionId={dialog.sectionId} close={close} />;
    case 'section':
      return <SectionForm sectionId={dialog.sectionId} close={close} />;
    case 'link':
      return <LinkForm bookId={dialog.bookId} linkId={dialog.linkId} close={close} />;
    case 'import':
      return <ImportForm close={close} />;
    case 'contacts':
      return <ContactsCard close={close} />;
    case 'backup':
      return <BackupForm close={close} />;
    case 'ai':
      return <AiForm close={close} />;
    case 'ai-plan':
      return <AiPlanForm plan={dialog.plan} source={dialog.source} items={dialog.items} close={close} />;
    case 'delete-section':
      return <DeleteSectionForm sectionId={dialog.sectionId} close={close} />;
    case 'place':
      return <PlaceForm tabs={dialog.tabs} close={close} />;
    case 'pick-tabs':
      return <PickTabsForm bookId={dialog.bookId} close={close} />;
    case 'confirm':
      return (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            close();
            dialog.action();
          }}
        >
          <Dialog.Title>{dialog.title}</Dialog.Title>
          <p className="muted">{dialog.text}</p>
          <Actions submit={dialog.confirm} close={close} danger={dialog.danger} />
        </form>
      );
  }
}

function Actions({ submit, close, extra, danger }: { submit: string; close: () => void; extra?: ReactNode; danger?: boolean }) {
  return (
    <div className="actions-row">
      <button type="submit" className={danger ? 'btn danger-fill' : 'btn brass'}>
        {submit}
      </button>
      <button type="button" className="btn" onClick={close}>
        Отмена
      </button>
      {extra}
    </div>
  );
}

function BookForm({ bookId, sectionId, close }: { bookId?: string; sectionId?: string; close: () => void }) {
  const lib = S().lib;
  const book = bookId ? lib.groups.find((g) => g.id === bookId) : undefined;
  const [name, setName] = useState(book?.name ?? '');
  const [color, setColor] = useState(book?.color ?? COVERS[Math.floor(Math.random() * COVERS.length)].value);
  const [section, setSection] = useState(book?.sectionId ?? sectionId ?? currentSection());
  const [note, setNote] = useState(book?.note ?? '');
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        saveBook({ id: book?.id, name: name.trim(), color, sectionId: section, note: note.trim() });
        close();
      }}
    >
      <Dialog.Title>{book ? 'Книга' : 'Новая книга'}</Dialog.Title>
      <div className="cover-preview" style={{ '--cover': color } as CSSProperties}>
        <span>{name.trim() || 'Без названия'}</span>
      </div>
      <label className="field">
        <span>Название</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="можно оставить пустым — назову по сайтам" />
      </label>
      <div className="field">
        <span>Переплёт</span>
        <Swatches options={COVERS} value={color} onChange={setColor} label="Цвет переплёта" variant="covers" />
      </div>
      <label className="field">
        <span>Шкаф</span>
        <select value={section} onChange={(e) => setSection(e.target.value)}>
          {lib.sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.icon} {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Заметка на форзаце</span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="например: вернуться после созвона" />
      </label>
      <Actions
        submit="Готово"
        close={close}
        extra={
          book && (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                close();
                removeBook(book.id);
              }}
            >
              Убрать в архив
            </button>
          )
        }
      />
    </form>
  );
}

function SectionForm({ sectionId, close }: { sectionId?: string; close: () => void }) {
  const lib = S().lib;
  const section = sectionId ? lib.sections.find((s) => s.id === sectionId) : undefined;
  const unused = SECTION_COLORS.find((c) => !lib.sections.some((s) => s.color === c.value)) ?? SECTION_COLORS[0];
  const [name, setName] = useState(section?.name ?? '');
  const [icon, setIcon] = useState(section?.icon ?? '📁');
  const [color, setColor] = useState(section?.color ?? unused.value);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        saveSection({ id: section?.id, name: name.trim(), icon, color });
        close();
      }}
    >
      <Dialog.Title>{section ? 'Шкаф' : 'Новый шкаф'}</Dialog.Title>
      <div className="plaque preview-plaque" style={{ '--c': color } as CSSProperties}>
        <span className="emoji-chip">{icon}</span>
        <h2>{name.trim() || 'Название шкафа'}</h2>
      </div>
      <label className="field">
        <span>Название</span>
        <input autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="например: Спортик" />
      </label>
      <div className="field">
        <span>Значок</span>
        <EmojiGrid value={icon} onChange={setIcon} color={color} />
      </div>
      <div className="field">
        <span>Цвет ярлыка</span>
        <Swatches options={SECTION_COLORS} value={color} onChange={setColor} label="Цвет ярлыка" />
      </div>
      <Actions
        submit="Готово"
        close={close}
        extra={
          section &&
          section.id !== INBOX && (
            <button
              type="button"
              id="dialog-danger"
              className="btn danger"
              onClick={() => askDeleteSection(section.id)}
            >
              Удалить шкаф
            </button>
          )
        }
      />
    </form>
  );
}

function LinkForm({ bookId, linkId, close }: { bookId: string; linkId: string; close: () => void }) {
  const link = S().lib.groups.find((g) => g.id === bookId)?.links.find((l) => l.id === linkId);
  const [title, setTitle] = useState(link?.title ?? '');
  const [url, setUrl] = useState(link?.url ?? '');
  const [note, setNote] = useState(link?.note ?? '');
  if (!link) return null;
  const badUrl = url.trim() !== '' && !isSafeUrl(url.trim());
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (badUrl) return;
        saveLink(bookId, linkId, { title: title.trim(), url: url.trim(), note: note.trim() });
        close();
      }}
    >
      <Dialog.Title>Глава</Dialog.Title>
      <label className="field">
        <span>Название</span>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="field">
        <span>Адрес</span>
        <input value={url} onChange={(e) => setUrl(e.target.value)} aria-invalid={badUrl} />
        {badUrl && <small className="error">Такой адрес открыть нельзя</small>}
      </label>
      <label className="field">
        <span>Заметка на полях</span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="например: ждём ответ по тикету" />
      </label>
      <Actions submit="Готово" close={close} />
    </form>
  );
}

// Удаление шкафа: один вопрос. Шкаф вместе с книгами уходит в архив, вернуть можно 30 дней,
// а сразу после удаления есть «Отменить» во всплывающей плашке.
function DeleteSectionForm({ sectionId, close }: { sectionId: string; close: () => void }) {
  const lib = S().lib;
  const section = lib.sections.find((s) => s.id === sectionId);
  if (!section) return null;
  const books = lib.groups.filter((g) => g.sectionId === sectionId).length;
  return (
    <form
      className="form delete-section"
      onSubmit={(e) => {
        e.preventDefault();
        close();
        deleteSection(sectionId, 'archive');
      }}
    >
      <Dialog.Title>Удалить шкаф «{section.name}»?</Dialog.Title>
      <p className="muted">{books ? `Шкаф и ${plural(books, BOOKS)} в нём уйдут в архив. Вернуть можно в течение 30 дней.` : 'Шкаф пустой.'}</p>
      <Actions submit="Удалить" danger close={close} />
    </form>
  );
}

function ImportForm({ close }: { close: () => void }) {
  const [text, setText] = useState('');
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const restore = (picked: File | undefined) => {
    if (!picked) return;
    close();
    void restoreFile(picked);
  };
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        importText(text);
        close();
      }}
    >
      <Dialog.Title>Импорт</Dialog.Title>
      <label className="field">
        <span>Текст из OneTab («Импорт и экспорт»)</span>
        <textarea autoFocus rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="https://… | Название" />
      </label>
      <div className="or-divider" role="separator">
        <span>или</span>
      </div>
      {/* файл копии: перетащить сюда или выбрать */}
      <button
        type="button"
        id="drop-file"
        className={over ? 'dropzone over' : 'dropzone'}
        onClick={() => file.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOver(false);
          restore(e.dataTransfer.files[0]);
        }}
      >
        <FileUp size={26} strokeWidth={1.7} aria-hidden />
        <strong>Восстановить из файла копии</strong>
        <span>Перетащите файл сюда или нажмите, чтобы выбрать · .json или .txt</span>
      </button>
      <input
        ref={file}
        id="file"
        type="file"
        accept=".json,.txt"
        hidden
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          restore(picked);
        }}
      />
      <Actions submit="Добавить" close={close} />
    </form>
  );
}
