'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { OfficeForm } from '../OfficeForm';
import { officeAction } from '../office-actions';

const reviewFeedback = createContext<(message: string) => void>(() => {});

export function OfficeReviewFeedback({ children }: { children: ReactNode }) {
  const [result, setResult] = useState<{ message: string }>();
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (result) notice.current?.focus();
  }, [result]);
  return (
    <reviewFeedback.Provider value={(message) => setResult({ message })}>
      <p
        className={result ? 'action-message' : 'sr-only'}
        ref={notice}
        role="status"
        tabIndex={-1}
      >
        {result?.message}
      </p>
      {children}
    </reviewFeedback.Provider>
  );
}

export function OfficeReviewAction(
  props: Omit<ComponentProps<typeof OfficeForm>, 'action'>
) {
  const report = useContext(reviewFeedback);
  return (
    <OfficeForm
      {...props}
      snapshotFields={['expectedState']}
      action={async (data) => {
        const response = await officeAction(data);
        if (!response.error && response.message && !response.copy) {
          report(response.message);
          return {};
        }
        return response;
      }}
    />
  );
}
