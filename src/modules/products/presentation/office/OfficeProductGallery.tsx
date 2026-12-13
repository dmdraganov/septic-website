'use client';

import {
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Grip, Pencil, Trash2 } from 'lucide-react';
import { moveGalleryImage } from '@/modules/products/domain/move-gallery-image';
import { Modal } from '@/shared/presentation/components/Modal';
import {
  ActionField,
  HiddenFields,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeProductForm } from './OfficeProductForm';
import { useGalleryTransition } from './OfficeProductChanges';
import type {
  FormAction,
  FormActionResult,
} from '@/shared/presentation/components/forms/form-action';

type GalleryImage = { path: string; alt: string | null };
type ActivePointer = {
  index: number;
  version: number;
  id: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  dragging: boolean;
};

export function OfficeProductGallery({
  id,
  images,
  version,
  action,
}: {
  id: number;
  images: GalleryImage[];
  version: number;
  action: FormAction;
}) {
  const router = useRouter();
  const descriptionId = useId();
  const list = useRef<HTMLOListElement>(null);
  const pointer = useRef<ActivePointer | null>(null);
  const focusAfterRemoval = useRef<{ path: string; index: number } | null>(
    null
  );
  const frame = useRef(0);
  const [drag, setDrag] = useState<{ from: number; to: number | null } | null>(
    null
  );
  const [removal, setRemoval] = useState<{
    index: number;
    version: number;
  } | null>(null);
  const [editingPath, setEditingPath] = useState<string | null>(null);
  const [pending, start] = useGalleryTransition();
  const [ordered, setOrdered] = useOptimistic(images);
  const [result, setResult] = useState<
    FormActionResult & { photoPath?: string }
  >({});
  const locked = pending || ordered.some(({ path }) => path === editingPath);
  const multiple = ordered.length > 1;

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    const removed = focusAfterRemoval.current;
    if (!removed || pending || images.some(({ path }) => path === removed.path))
      return;
    focusAfterRemoval.current = null;
    const target =
      list.current?.querySelector(
        `[data-photo-index="${Math.min(removed.index, images.length - 1)}"] .office-gallery-delete`
      ) ?? document.querySelector('#product-gallery summary');
    if (target instanceof HTMLElement) target.focus();
  }, [images, pending]);

  function itemAt(x: number, y: number) {
    const item = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>('[data-photo-index]');
    return item && list.current?.contains(item)
      ? Number(item.dataset.photoIndex)
      : null;
  }

  function highlight(active: ActivePointer) {
    const to = itemAt(active.x, active.y);
    setDrag((current) =>
      current?.from === active.index && current.to === to
        ? current
        : { from: active.index, to }
    );
  }

  function scrollWhileDragging() {
    const active = pointer.current;
    if (!active?.dragging) return;
    const edge = 64;
    const offset =
      active.y < edge
        ? active.y - edge
        : Math.max(0, active.y - (window.innerHeight - edge));
    if (offset) {
      window.scrollBy({
        top: Math.max(-20, Math.min(20, offset / 3)),
        behavior: 'instant',
      });
      highlight(active);
    }
    frame.current = requestAnimationFrame(scrollWhileDragging);
  }

  function cancelDrag() {
    pointer.current = null;
    cancelAnimationFrame(frame.current);
    setDrag(null);
  }

  function changeGallery(index: number, expectedVersion: number, to?: number) {
    if (locked || index === to) return;
    setResult({});
    start(async () => {
      if (to !== undefined) setOrdered(moveGalleryImage(images, index, to));
      const data = new FormData();
      data.set('operation', to === undefined ? 'remove' : 'move');
      data.set('id', String(id));
      data.set('index', String(index));
      data.set('version', String(expectedVersion));
      if (to !== undefined) data.set('to', String(to));
      try {
        const response = await action(data);
        if (response.error) router.refresh();
        if (!response.error && to === undefined)
          focusAfterRemoval.current = { path: images[index].path, index };
        setResult(response);
      } catch {
        router.refresh();
        setResult({
          error: 'Связь прервалась. Повторите попытку.',
          reload: true,
        });
      }
    });
  }

  async function saveDescription(path: string, data: FormData) {
    const response = await action(data);
    if (!response.error) {
      setResult({ ...response, photoPath: path });
      setEditingPath(null);
    }
    return response;
  }

  function startDrag(event: PointerEvent<HTMLSpanElement>, index: number) {
    if (locked || pointer.current || !event.isPrimary || event.button !== 0)
      return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = {
      id: event.pointerId,
      index,
      version,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
    };
  }

  function continueDrag(event: PointerEvent<HTMLSpanElement>) {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    active.x = event.clientX;
    active.y = event.clientY;
    if (!active.dragging) {
      if (Math.hypot(active.x - active.startX, active.y - active.startY) < 5)
        return;
      active.dragging = true;
      frame.current = requestAnimationFrame(scrollWhileDragging);
    }
    highlight(active);
  }

  function finishDrag(event: PointerEvent<HTMLSpanElement>) {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    const target = itemAt(event.clientX, event.clientY);
    cancelDrag();
    if (active.dragging && target !== null && active.version === version) {
      changeGallery(active.index, active.version, target);
    }
  }

  return (
    <>
      <p className="office-muted">
        {multiple
          ? 'Перетащите фото за ручку или выберите позицию. Первое фото показывается на обложке модели в каталоге.'
          : ordered.length
            ? 'Это фото показывается на обложке модели в каталоге.'
            : 'Загрузите первое фото. Оно станет обложкой модели в каталоге.'}
      </p>
      {ordered.length > 0 && (
        <ol ref={list} className="office-gallery" aria-busy={pending}>
          {ordered.map((image, index) => (
            <li
              key={image.path}
              data-photo-index={index}
              data-cover={index === 0 || undefined}
              data-drag-source={drag?.from === index || undefined}
              data-drop-target={
                (drag?.to === index && drag.from !== index) || undefined
              }
            >
              <div className="office-gallery-photo">
                {image.path.startsWith('/api/admin/media/products/') ? (
                  <Image
                    src={image.path}
                    alt=""
                    width={400}
                    height={300}
                    loading="lazy"
                    draggable={false}
                    unoptimized
                  />
                ) : (
                  <span>Фото недоступно</span>
                )}
                {index === 0 && (
                  <span className="office-gallery-cover">1 — обложка</span>
                )}
                {multiple && (
                  <span
                    aria-hidden="true"
                    title="Перетащить фото"
                    className="office-gallery-grip"
                    data-disabled={locked || undefined}
                    onPointerDown={(event) => startDrag(event, index)}
                    onPointerMove={continueDrag}
                    onPointerUp={finishDrag}
                    onPointerCancel={cancelDrag}
                    onLostPointerCapture={cancelDrag}
                  >
                    <Grip size={20} />
                  </span>
                )}
              </div>
              <div className="office-gallery-card-body">
                <div className="office-gallery-controls">
                  {multiple && (
                    <select
                      aria-label={`Позиция фото ${index + 1}`}
                      value={index}
                      disabled={locked}
                      onChange={(event) =>
                        changeGallery(
                          index,
                          version,
                          Number(event.target.value)
                        )
                      }
                    >
                      {ordered.map(({ path }, position) => (
                        <option key={path} value={position}>
                          {position === 0
                            ? '1 — обложка'
                            : `Позиция ${position + 1}`}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    className="icon-button office-gallery-delete"
                    title="Удалить фото"
                    aria-label={`Удалить фото ${index + 1}`}
                    disabled={locked}
                    onClick={() => setRemoval({ index, version })}
                  >
                    <Trash2 size={20} aria-hidden />
                  </button>
                </div>
                <PhotoDescription
                  alt={image.alt}
                  number={index + 1}
                  locked={locked}
                  notice={
                    result.photoPath === image.path ? result.message : undefined
                  }
                  onEdit={() => {
                    setResult({});
                    setEditingPath(image.path);
                  }}
                  editor={
                    editingPath === image.path
                      ? {
                          fields: { id, index, version },
                          action: (data) => saveDescription(image.path, data),
                          close: () => setEditingPath(null),
                        }
                      : undefined
                  }
                />
              </div>
            </li>
          ))}
        </ol>
      )}
      {pending && (
        <p role="status" className="office-muted">
          Сохраняем галерею…
        </p>
      )}
      {!pending && !result.photoPath && result.message && (
        <p role="status" className="action-message">
          {result.message}
        </p>
      )}
      {result.error && (
        <p role="alert" className="action-alert">
          {result.error}
        </p>
      )}
      {result.error && (
        <button
          type="button"
          className="action-button action-secondary office-gallery-reload"
          onClick={() => {
            setResult({});
            start(() => router.refresh());
          }}
        >
          Повторить загрузку галереи
        </button>
      )}
      <Modal
        open={removal !== null}
        onClose={() => setRemoval(null)}
        title="Удалить фото?"
        descriptionId={descriptionId}
        className="compact-modal action-confirm"
      >
        <h2>Удалить фото?</h2>
        <p id={descriptionId}>
          {removal?.index === 0 && multiple
            ? 'Фото будет удалено из черновика. Следующее фото станет обложкой.'
            : 'Фото будет удалено из черновика галереи.'}
        </p>
        <div className="action-row">
          <button
            type="button"
            data-initial-focus
            className="action-button action-secondary"
            onClick={() => setRemoval(null)}
          >
            Оставить фото
          </button>
          <button
            type="button"
            className="action-button"
            onClick={() => {
              if (!removal) return;
              setRemoval(null);
              changeGallery(removal.index, removal.version);
            }}
          >
            Удалить фото
          </button>
        </div>
      </Modal>
    </>
  );
}

function PhotoDescription({
  alt,
  number,
  locked,
  notice,
  onEdit,
  editor,
}: {
  alt: string | null;
  number: number;
  locked: boolean;
  notice?: string;
  onEdit: () => void;
  editor?: {
    fields: { id: number; index: number; version: number };
    action: FormAction;
    close: () => void;
  };
}) {
  const editorElement = useRef<HTMLDivElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const editing = Boolean(editor);

  useEffect(() => {
    if (editing) {
      wasEditing.current = true;
      editorElement.current?.querySelector('textarea')?.focus();
    } else if (wasEditing.current) {
      editButton.current?.focus();
      wasEditing.current = false;
    }
  }, [editing]);

  if (editor)
    return (
      <div className="office-gallery-description-editor" ref={editorElement}>
        <OfficeProductForm action={editor.action} submit="Сохранить" inline>
          <HiddenFields
            fields={{ operation: 'editPhotoAlt', ...editor.fields }}
          />
          <ActionField
            name="alt"
            type="textarea"
            label={`Описание фото ${number}`}
            initial={alt}
            maxLength={250}
            hint="До 250 символов."
          />
          <button
            type="button"
            className="action-button action-secondary"
            onClick={editor.close}
          >
            Отмена
          </button>
        </OfficeProductForm>
      </div>
    );

  const label = alt ? 'Изменить описание' : 'Добавить описание';
  return (
    <div className="office-gallery-description">
      <p className={alt ? undefined : 'office-muted'}>
        {alt || 'Без описания'}
      </p>
      <button
        ref={editButton}
        className="icon-button office-gallery-edit"
        type="button"
        title={label}
        aria-label={`${label} фото ${number}`}
        disabled={locked}
        onClick={onEdit}
      >
        <Pencil size={20} aria-hidden />
      </button>
      {notice && (
        <small className="office-gallery-description-notice" role="status">
          {notice}
        </small>
      )}
    </div>
  );
}
