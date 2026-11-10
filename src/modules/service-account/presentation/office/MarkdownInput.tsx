'use client';

import { useRef, useState } from 'react';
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
  toolbarPlugin,
  UndoRedo,
  CreateLink,
  DiffSourceToggleWrapper,
} from '@mdxeditor/editor';
import '@mdxeditor/editor/style.css';
import { useOfficeFieldError } from './OfficeForm';

export function MarkdownInput({ initial }: { initial: string }) {
  const fieldError = useOfficeFieldError('markdown');
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="office-field">
      <span id="office-markdown-label">Текст документа *</span>
      <MDXEditor
        markdown={initial}
        onChange={(markdown, initialNormalization) => {
          setValue(markdown);
          if (!initialNormalization) {
            input.current?.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }}
        onError={({ error }) => setError(error)}
        contentEditableClassName="office-document-editor"
        aria-label="Текст документа"
        plugins={[
          headingsPlugin(),
          listsPlugin(),
          linkPlugin(),
          linkDialogPlugin(),
          markdownShortcutPlugin(),
          diffSourcePlugin({ viewMode: 'rich-text' }),
          toolbarPlugin({
            toolbarContents: () => (
              <DiffSourceToggleWrapper>
                <UndoRedo />
                <BlockTypeSelect />
                <BoldItalicUnderlineToggles />
                <ListsToggle />
                <CreateLink />
              </DiffSourceToggleWrapper>
            ),
          }),
        ]}
      />
      <input ref={input} type="hidden" name="markdown" value={value} />
      {fieldError && (
        <p role="alert" className="office-alert">
          {fieldError}
        </p>
      )}
      {error && (
        <p role="alert" className="office-alert">
          Проверьте разметку в режиме исходного текста.
        </p>
      )}
    </div>
  );
}
