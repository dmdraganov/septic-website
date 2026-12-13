'use client';

import { useId, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Check, ChevronRight, Search } from 'lucide-react';
import { Modal } from '@/shared/presentation/components/Modal';
import {
  actionFieldErrors,
  useActionFieldError,
} from '@/shared/presentation/components/forms/use-action-validation';
import { OfficeSearchField } from '../OfficeSearchField';
import { OfficeSearchSubmit } from '../OfficeSearchSubmit';
import { findOfficeAccounts } from './access-actions';
import { requestAccountSearchSchema } from '../office-form-schemas';

export type OfficeAccount = {
  id: number;
  name: string | null;
  email: string;
  phone: string | null;
};

type Contact = { name: string; phone: string };

type Result =
  | { state: 'pending' }
  | { state: 'error'; message: string }
  | { state: 'ready'; accounts: OfficeAccount[]; total: number };

function AccountIdentity({ account }: { account: OfficeAccount }) {
  return (
    <>
      <strong>{account.name || account.email}</strong>
      <span className="office-account-number">№{account.id}</span>
      {account.name && <span>{account.email}</span>}
      <span>{account.phone || 'Телефон не указан'}</span>
    </>
  );
}

export function OfficeAccountChoice({
  initialQuery,
  selected,
  matches,
  excludedId,
  contact,
  onSelect,
}: {
  initialQuery: string;
  selected?: OfficeAccount;
  matches: OfficeAccount[];
  excludedId?: number;
  contact: Contact;
  onSelect: (account: OfficeAccount) => void;
}) {
  const [dialog, setDialog] = useState<HTMLElement>();
  const [result, setResult] = useState<Result>();
  const [queryError, setQueryError] = useState<string>();
  const requestNumber = useRef(0);
  const value = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const dialogId = useId();
  const contactId = useId();
  const error = useActionFieldError('userId');
  const pending = result?.state === 'pending';

  async function search(raw: string, field?: HTMLInputElement) {
    const request = ++requestNumber.current;
    setQueryError(undefined);
    const parsed = requestAccountSearchSchema.safeParse({ query: raw });
    if (!parsed.success) {
      setResult(undefined);
      setQueryError(parsed.error.issues[0]?.message);
      field?.focus();
      return;
    }
    setResult({ state: 'pending' });
    try {
      const response = await findOfficeAccounts(parsed.data.query);
      if (request === requestNumber.current) {
        setResult({ state: 'ready', ...response });
      }
    } catch {
      if (request === requestNumber.current) {
        setResult({
          state: 'error',
          message: 'Не удалось найти аккаунты. Повторите поиск.',
        });
      }
    }
  }

  function close() {
    requestNumber.current++;
    setDialog(undefined);
  }

  function select(account: OfficeAccount) {
    if (account.id !== selected?.id) {
      // The parent form reads FormData when the input event reaches it.
      flushSync(() => {
        onSelect(account);
      });
      value.current?.dispatchEvent(new Event('input', { bubbles: true }));
    }
    close();
  }

  return (
    <div className="office-account-choice">
      <input
        type="hidden"
        name="userId"
        ref={value}
        value={selected?.id ?? ''}
      />
      {matches.length > 1 && (
        <ul className="office-account-options">
          {matches.map((account) => (
            <li key={account.id}>
              <button
                type="button"
                aria-pressed={account.id === selected?.id}
                onClick={() => select(account)}
              >
                <span className="office-account-identity">
                  <AccountIdentity account={account} />
                </span>
                {account.id === selected?.id && <Check size={20} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="office-account-actions">
        <button
          type="button"
          className="action-button action-secondary"
          aria-haspopup="dialog"
          aria-controls={dialog ? dialogId : undefined}
          aria-label={selected ? 'Выбрать другой аккаунт' : undefined}
          aria-describedby={error ? errorId : undefined}
          data-action-field="userId"
          onClick={(event) => {
            const trigger = event.currentTarget;
            trigger.focus();
            setDialog(trigger.closest<HTMLElement>('.office') ?? document.body);
            setQueryError(undefined);
            setResult(undefined);
            if (initialQuery.trim()) void search(initialQuery);
          }}
        >
          <Search size={18} aria-hidden />
          {selected ? 'Выбрать другой' : 'Выбрать аккаунт'}
        </button>
      </div>
      {error && (
        <p id={errorId} className="action-alert" role="alert">
          {error}
        </p>
      )}
      {dialog &&
        createPortal(
          <Modal
            id={dialogId}
            open
            onClose={close}
            title="Выбрать аккаунт"
            descriptionId={contactId}
            className="office-account-dialog"
          >
            <h2 tabIndex={-1} data-initial-focus>
              Выбрать аккаунт
            </h2>
            <div id={contactId} className="office-account-contact">
              <span>Контакт в заявке</span>
              <strong>{contact.name}</strong>
              <span>{contact.phone}</span>
            </div>
            <form
              role="search"
              aria-label="Поиск аккаунта"
              className="office-account-search"
              noValidate
              onBlur={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.stopPropagation();
                  close();
                }
              }}
              onInput={(event) => {
                event.stopPropagation();
                requestNumber.current++;
                setQueryError(undefined);
                setResult(undefined);
              }}
              onSubmit={(event) => {
                event.preventDefault();
                event.stopPropagation();
                const field = event.currentTarget.elements.namedItem('query');
                if (!pending && field instanceof HTMLInputElement)
                  void search(field.value, field);
              }}
            >
              <actionFieldErrors.Provider
                value={
                  queryError
                    ? { query: { type: 'validate', message: queryError } }
                    : {}
                }
              >
                <OfficeSearchField
                  name="query"
                  label="Поиск аккаунта"
                  placeholder="Имя, телефон, почта или №123"
                  initial={initialQuery}
                />
              </actionFieldErrors.Provider>
              <OfficeSearchSubmit pending={pending} />
            </form>
            <div className="office-account-results">
              {result?.state === 'error' && (
                <p role="alert" className="action-alert">
                  {result.message}
                </p>
              )}
              <p className="office-muted" role="status">
                {pending && 'Ищем аккаунты…'}
                {result?.state === 'ready' &&
                  (result.total === 0
                    ? 'Аккаунты не найдены. Попробуйте другой запрос.'
                    : result.total > result.accounts.length
                      ? `Показано ${result.accounts.length} из ${result.total}. Уточните запрос по телефону, почте или номеру аккаунта.`
                      : `Найдено аккаунтов: ${result.total}.`)}
              </p>
              {result?.state === 'ready' && result.accounts.length > 0 && (
                <ul className="office-account-options">
                  {result.accounts.map((account) => (
                    <li key={account.id}>
                      <button
                        type="button"
                        disabled={account.id === excludedId}
                        data-selected={selected?.id === account.id || undefined}
                        onClick={() => select(account)}
                      >
                        <span className="office-account-identity">
                          <AccountIdentity account={account} />
                          {account.id === excludedId && (
                            <span>Доступ уже открыт</span>
                          )}
                        </span>
                        {selected?.id === account.id ? (
                          <>
                            <span className="sr-only">Выбран</span>
                            <Check size={20} aria-hidden />
                          </>
                        ) : (
                          <ChevronRight size={20} aria-hidden />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Modal>,
          dialog
        )}
    </div>
  );
}
