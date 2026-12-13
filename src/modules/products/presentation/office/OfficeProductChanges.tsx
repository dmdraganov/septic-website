'use client';

import {
  createContext,
  useContext,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { useHasUnsavedActionChanges } from '@/shared/presentation/components/forms/ActionForm';
import styles from './product-editor.module.css';

const galleryTransition = createContext<ReturnType<
  typeof useTransition
> | null>(null);

export function OfficeProductChanges({ children }: { children: ReactNode }) {
  const transition = useTransition();
  return (
    <galleryTransition.Provider value={transition}>
      {children}
    </galleryTransition.Provider>
  );
}

export function useGalleryTransition() {
  const transition = useContext(galleryTransition);
  if (!transition) throw new Error('Не найден редактор модели.');
  return transition;
}

export function ProductPublicationGuard({ children }: { children: ReactNode }) {
  const [pending] = useGalleryTransition();
  return pending ? (
    <p role="status" className="office-publication">
      Сохраняем галерею…
    </p>
  ) : (
    children
  );
}

export function ProductVisibilityGuard({ children }: { children: ReactNode }) {
  const dirty = useHasUnsavedActionChanges();
  const [pending] = useGalleryTransition();
  return (
    <>
      {dirty && <p role="status">Сначала сохраните или отмените правки.</p>}
      <fieldset className={styles.actions} disabled={dirty || pending}>
        {children}
      </fieldset>
    </>
  );
}

export function ProductReset({
  children,
  formId,
}: {
  children: ReactNode;
  formId: string;
}) {
  const [generation, setGeneration] = useState(0);
  const dirty = useHasUnsavedActionChanges(formId);
  return (
    <>
      <div key={generation}>{children}</div>
      {dirty && (
        <button
          className="action-button action-secondary"
          type="button"
          onClick={() => setGeneration((value) => value + 1)}
        >
          Отменить правки
        </button>
      )}
    </>
  );
}
