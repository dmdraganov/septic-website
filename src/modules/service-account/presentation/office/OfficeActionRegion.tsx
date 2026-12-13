'use client';

import { createContext, useState, type ReactNode } from 'react';
import styles from './styles/action-dialog.module.css';

export const panelFeedback = createContext<((message?: string) => void) | null>(
  null
);

export function ActionFeedback({ message }: { message?: string }) {
  return message ? (
    <span className={styles.feedback} role="status">
      {message}
    </span>
  ) : null;
}

// Keep feedback visible even when the action disappears after a refresh.
export function OfficeActionRegion({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string>();
  return (
    <panelFeedback.Provider value={setMessage}>
      <ActionFeedback message={message} />
      {children}
    </panelFeedback.Provider>
  );
}
