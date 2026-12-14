'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  diffSourcePlugin,
  headingsPlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  ListsToggle,
  markdownShortcutPlugin,
  MDXEditor,
  type MDXEditorMethods,
  toolbarPlugin,
  UndoRedo,
  CreateLink,
  DiffSourceToggleWrapper,
  type Translation,
} from '@mdxeditor/editor';
import '@mdxeditor/editor/style.css';
import styles from './markdown-input.module.css';
import {
  useActionFieldError,
  useActionPending,
} from '@/shared/presentation/components/forms/ActionForm';

const messages: Record<string, string> = {
  'contentArea.editableMarkdown': 'Текст документа',
  'toolbar.undo': 'Отменить {{shortcut}}',
  'toolbar.redo': 'Повторить {{shortcut}}',
  'toolbar.blockTypes.paragraph': 'Абзац',
  'toolbar.blockTypes.heading': 'Заголовок {{level}}',
  'toolbar.blockTypeSelect.selectBlockTypeTooltip': 'Выбрать тип блока',
  'toolbar.blockTypeSelect.placeholder': 'Тип блока',
  'toolbar.bold': 'Полужирный',
  'toolbar.removeBold': 'Убрать полужирный',
  'toolbar.italic': 'Курсив',
  'toolbar.removeItalic': 'Убрать курсив',
  'toolbar.bulletedList': 'Маркированный список',
  'toolbar.numberedList': 'Нумерованный список',
  'toolbar.checkList': 'Список с флажками',
  'toolbar.link': 'Добавить ссылку',
  'toolbar.richText': 'Форматированный текст',
  'toolbar.diffMode': 'Сравнение с исходным текстом',
  'toolbar.source': 'Исходный текст',
  'toolbar.toggleGroup': 'Инструменты форматирования',
  'createLink.url': 'Адрес ссылки',
  'createLink.urlPlaceholder': 'Вставьте адрес…',
  'createLink.textTooltip': 'Текст, который увидит читатель',
  'createLink.text': 'Текст ссылки',
  'createLink.titleTooltip': 'Подсказка при наведении',
  'createLink.title': 'Подсказка ссылки',
  'createLink.saveTooltip': 'Сохранить ссылку',
  'createLink.cancelTooltip': 'Отменить изменение',
  'dialogControls.save': 'Сохранить',
  'dialogControls.cancel': 'Отмена',
  'linkPreview.edit': 'Редактировать ссылку',
  'linkPreview.copyToClipboard': 'Копировать адрес',
  'linkPreview.copied': 'Скопировано',
  'linkPreview.remove': 'Удалить ссылку',
};

const translate: Translation = (key, fallback, values) =>
  (messages[key] ?? fallback).replace(/\{\{(\w+)\}\}/g, (token, name: string) =>
    String(values?.[name] ?? token)
  );

function FormatTools({ focusEditor }: { focusEditor: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  function close() {
    setExpanded(false);
    focusEditor();
  }
  return (
    <div
      className={styles.tools}
      onKeyDown={(event) => {
        if (expanded && event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      }}
    >
      <BoldItalicUnderlineToggles options={['Bold', 'Italic']} />
      <CreateLink />
      <button
        type="button"
        className={styles.more}
        aria-expanded={expanded}
        aria-controls={id}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => (expanded ? close() : setExpanded(true))}
      >
        Ещё
      </button>
      <div className={styles.extra} id={id} data-expanded={expanded}>
        <UndoRedo />
        <BlockTypeSelect />
        <ListsToggle />
      </div>
    </div>
  );
}

export function MarkdownInput({
  initial,
  onEdit,
}: {
  initial: string;
  onEdit: (baseline: string, value: string) => void;
}) {
  const fieldError = useActionFieldError('markdown');
  const pending = useActionPending();
  const [value, setValue] = useState(initial);
  const baseline = useRef(initial);
  const methods = useRef<MDXEditorMethods>(null);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const id = useId();
  const message = fieldError || error;

  useEffect(() => {
    const root = editor.current;
    if (!root) return;

    function labelEditable() {
      for (const field of root!.querySelectorAll(
        '.office-document-editor[contenteditable="true"], .cm-content[contenteditable="true"]'
      )) {
        field.setAttribute('aria-labelledby', id + '-label');
        field.setAttribute('aria-required', 'true');
        field.setAttribute('data-action-field', 'markdown');
        field.setAttribute(
          'aria-describedby',
          [id + '-hint', message && id + '-error'].filter(Boolean).join(' ')
        );
        if (message) {
          field.setAttribute('aria-invalid', 'true');
        } else {
          field.removeAttribute('aria-invalid');
        }
      }
    }

    labelEditable();
    // Switching modes mounts a different editable element.
    const observer = new MutationObserver(labelEditable);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [id, message]);

  return (
    <div
      className={`action-field office-markdown-field ${styles.field}`}
      ref={editor}
    >
      <span id={id + '-label'}>Текст документа *</span>
      <small id={id + '-hint'}>До 100 000 символов.</small>
      <MDXEditor
        ref={methods}
        markdown={initial}
        readOnly={pending}
        onChange={(markdown, initialNormalization) => {
          setValue(markdown);
          setError('');
          if (initialNormalization) baseline.current = markdown;
          if (!initialNormalization && input.current) {
            onEdit(baseline.current, markdown);
            input.current.value = markdown;
            input.current.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }}
        onError={() =>
          setError('Проверьте разметку в режиме исходного текста.')
        }
        contentEditableClassName={`office-document-editor ${styles.text}`}
        translation={translate}
        plugins={[
          headingsPlugin(),
          listsPlugin(),
          linkPlugin(),
          linkDialogPlugin(),
          markdownShortcutPlugin(),
          diffSourcePlugin({ viewMode: 'rich-text', diffMarkdown: initial }),
          toolbarPlugin({
            toolbarContents: () => (
              <DiffSourceToggleWrapper options={['rich-text', 'source']}>
                <FormatTools focusEditor={() => methods.current?.focus()} />
              </DiffSourceToggleWrapper>
            ),
          }),
        ]}
      />
      <input ref={input} type="hidden" name="markdown" value={value} />
      {message && (
        <p role="alert" id={id + '-error'} className="action-alert">
          {message}
        </p>
      )}
    </div>
  );
}
