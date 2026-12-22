'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ChangeEventHandler,
  type ReactNode,
} from 'react';
import { Modal } from '@/shared/presentation/components/Modal';
import { useUnsavedChangesGuard } from '@/shared/presentation/hooks/useUnsavedChangesGuard';
import { useRouter } from 'next/navigation';
import { Check, Copy, LoaderCircle } from 'lucide-react';
import type { FormAction, FormActionResult } from './form-action';
import {
  actionFieldErrors,
  focusInvalidActionField,
  hasActionField,
  useActionFieldError,
  useActionValidation,
  type ActionFieldDependencies,
  type ActionValidator,
} from './use-action-validation';
import { useMaskito } from '@maskito/react';
import {
  phoneInputPattern,
  phoneInputPlaceholder,
  phoneMaskOptions,
} from '../../lib/phone-input';

export { useActionFieldError } from './use-action-validation';
const formGroup = createContext<((id: string, dirty: boolean) => void) | null>(
  null
);
const formGroupChanges = createContext<ReadonlySet<string>>(new Set());
const actionPending = createContext(false);

export function useHasUnsavedActionChanges(formId?: string) {
  const dirtyForms = useContext(formGroupChanges);
  return formId ? dirtyForms.has(formId) : dirtyForms.size > 0;
}

export function useActionPending() {
  return useContext(actionPending);
}

type ActionConfirmation = { description: string; submit?: string };

export function ActionFormGroup({
  children,
  watchHistory = false,
}: {
  children: ReactNode;
  watchHistory?: boolean;
}) {
  const [dirtyForms, setDirtyForms] = useState<ReadonlySet<string>>(new Set());
  const discard = useCallback(() => setDirtyForms(new Set()), []);
  const navigation = useUnsavedChangesGuard(
    dirtyForms.size > 0,
    discard,
    watchHistory
  );
  const markDirty = useCallback((id: string, dirty: boolean) => {
    setDirtyForms((current) => {
      if (current.has(id) === dirty) return current;
      const next = new Set(current);
      if (dirty) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  return (
    <formGroup.Provider value={markDirty}>
      <formGroupChanges.Provider value={dirtyForms}>
        {children}
        <LeaveFormDialog navigation={navigation} />
      </formGroupChanges.Provider>
    </formGroup.Provider>
  );
}

export function LeaveFormDialog({
  navigation,
  closing = false,
}: {
  navigation: ReturnType<typeof useUnsavedChangesGuard>;
  closing?: boolean;
}) {
  const description = useId();
  const action = closing ? 'Закрыть без сохранения' : 'Уйти без сохранения';
  return (
    <Modal
      open={navigation.isConfirming}
      onClose={navigation.cancelNavigation}
      title={action + '?'}
      descriptionId={description}
      className="compact-modal action-confirm"
    >
      <h2>{action}?</h2>
      <p id={description}>
        {closing
          ? 'Введённые данные в этой форме будут потеряны.'
          : 'Несохранённые данные на этой странице будут потеряны.'}
      </p>
      <div className="action-row">
        <button
          type="button"
          data-initial-focus
          className="action-button"
          onClick={navigation.cancelNavigation}
        >
          Продолжить редактирование
        </button>
        <button
          type="button"
          className="action-button action-danger-outline"
          onClick={navigation.confirmNavigation}
        >
          Отбросить изменения
        </button>
      </div>
    </Modal>
  );
}

export function ActionForm({
  id,
  action,
  children,
  submit,
  inline = false,
  secondary = false,
  destructive = false,
  confirmation,
  confirmationDetails,
  protectChanges = false,
  resetOnSuccess = false,
  submitDisabled = false,
  snapshotFields = [],
  pendingLabel = 'Сохраняем…',
  successLabel,
  onSuccess,
  validate,
  fieldDependencies,
  icon,
  externalSubmit = false,
}: {
  id?: string;
  action: FormAction;
  children?: ReactNode;
  submit: string;
  inline?: boolean;
  secondary?: boolean;
  destructive?: boolean;
  confirmation?: string;
  confirmationDetails?: (data: FormData) => ActionConfirmation | undefined;
  protectChanges?: boolean;
  resetOnSuccess?: boolean;
  submitDisabled?: boolean;
  snapshotFields?: readonly string[];
  pendingLabel?: string;
  successLabel?: string;
  onSuccess?: (result: FormActionResult) => void;
  validate?: ActionValidator;
  fieldDependencies?: ActionFieldDependencies;
  icon?: ReactNode;
  externalSubmit?: boolean;
}) {
  const router = useRouter();
  const group = useContext(formGroup);
  const formId = useId();
  const groupId = id ?? formId;
  const [pending, start] = useTransition();
  const [result, setResult] = useState<FormActionResult>({});
  const [copied, setCopied] = useState(false);
  const [dirty, setDirty] = useState(false);
  const navigation = useUnsavedChangesGuard(
    !group && protectChanges && dirty,
    () => setDirty(false)
  );
  const validation = useActionValidation(validate, fieldDependencies);
  const { formRef, errors, clearErrors, setError } = validation;
  const focusAfterSubmit = useRef(false);
  const externalError = useRef<HTMLParagraphElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [dialogDetails, setDialogDetails] = useState<ActionConfirmation>();
  const savedData = useRef<FormData | null>(null);
  const original = useRef<FormData | null>(null);

  function rememberSnapshot(form: HTMLFormElement) {
    original.current ??= new FormData(form);
  }

  function markDirty(value: boolean) {
    if (!protectChanges) return;
    if (group) group(groupId, value);
    else setDirty(value);
  }

  useEffect(() => () => group?.(groupId, false), [group, groupId]);

  useEffect(() => {
    if (dialogDetails && !dialog.current?.open) dialog.current?.showModal();
  }, [dialogDetails]);

  useEffect(() => {
    if (externalSubmit && !pending && result.error && !result.fields)
      externalError.current?.focus();
  }, [externalSubmit, pending, result.error, result.fields]);

  useEffect(() => {
    if (pending || !focusAfterSubmit.current || !formRef.current) return;
    focusAfterSubmit.current = false;
    focusInvalidActionField(formRef.current, errors);
  }, [pending, errors, formRef]);

  function send(data: FormData) {
    for (const name of snapshotFields) {
      if (!original.current) break;
      const value = original.current.get(name);
      if (typeof value === 'string') data.set(name, value);
      else data.delete(name);
    }
    setResult({});
    clearErrors();
    setCopied(false);
    start(async () => {
      try {
        const response = await action(data);
        const outsideFields = Object.keys(response.fields ?? {}).some(
          (name) => !hasActionField(formRef.current, name)
        );
        for (const [name, message] of Object.entries(response.fields ?? {})) {
          setError(name, { type: 'server', message });
          focusAfterSubmit.current = true;
        }
        setResult(
          !response.error && successLabel
            ? { ...response, message: successLabel }
            : {
                ...response,
                fields: outsideFields ? undefined : response.fields,
              }
        );
        if (response.error) return;
        original.current = null;
        markDirty(false);
        if (resetOnSuccess) formRef.current?.reset();
        onSuccess?.(response);
        if (response.href) {
          if (response.replace) router.replace(response.href);
          else router.push(response.href);
        }
        router.refresh();
      } catch {
        setResult({ error: 'Связь прервалась. Повторите попытку.' });
      }
    });
  }

  return (
    <>
      <form
        id={id}
        ref={formRef}
        noValidate={Boolean(validate)}
        onBlur={validation.onBlur}
        onInput={(event) => {
          validation.onInput(event);
          if (
            !(event.target instanceof Element) ||
            event.target.closest('[data-action-ignore]') ||
            !event.target.closest('[name], [data-action-field]')
          )
            return;
          rememberSnapshot(event.currentTarget);
          markDirty(true);
        }}
        className={inline ? 'action-form action-form-inline' : 'action-form'}
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          if (pending || validation.isSubmitting || submitDisabled) return;
          const form = event.currentTarget;
          void validation.handleSubmit(
            () => {
              rememberSnapshot(form);
              const data = new FormData(form);
              const details = confirmationDetails?.(data);
              const description = details?.description ?? confirmation;
              if (description && dialog.current) {
                savedData.current = data;
                setDialogDetails({ description, submit: details?.submit });
              } else send(data);
            },
            (fields) => {
              const hasField = focusInvalidActionField(form, fields);
              setResult(
                hasField
                  ? {}
                  : {
                      error: Object.values(fields)[0]?.message as
                        string | undefined,
                    }
              );
            }
          )(event);
        }}
      >
        <actionFieldErrors.Provider value={{ ...errors }}>
          <fieldset disabled={pending}>
            <actionPending.Provider value={pending}>
              {children}
            </actionPending.Provider>
            {!externalSubmit && (
              <button
                type="submit"
                disabled={submitDisabled}
                data-pending={pending || undefined}
                className={
                  'action-button' +
                  (destructive
                    ? ' action-danger-outline'
                    : secondary
                      ? ' action-secondary'
                      : '')
                }
              >
                <span className="action-submit-label">
                  <span
                    hidden={pending}
                    className={icon ? 'action-submit-pending' : undefined}
                  >
                    {icon}
                    {submit}
                  </span>
                  <span className="action-submit-pending" hidden={!pending}>
                    <LoaderCircle
                      size={18}
                      className="loading-spinner"
                      aria-hidden
                    />
                    {pendingLabel}
                  </span>
                </span>
              </button>
            )}
          </fieldset>
        </actionFieldErrors.Provider>
        {(confirmation || confirmationDetails) && (
          <dialog
            ref={dialog}
            className="modal compact-modal action-confirm"
            aria-labelledby={formId + '-confirm'}
            aria-describedby={formId + '-consequence'}
          >
            <h2 id={formId + '-confirm'}>{submit}</h2>
            <p id={formId + '-consequence'}>
              {dialogDetails?.description ?? confirmation}
            </p>
            <div className="action-row">
              <button
                type="button"
                className="action-button action-secondary"
                onClick={() => dialog.current?.close()}
              >
                Вернуться
              </button>
              <button
                type="button"
                className={
                  destructive ? 'action-button action-danger' : 'action-button'
                }
                onClick={() => {
                  dialog.current?.close();
                  if (savedData.current) send(savedData.current);
                }}
              >
                {dialogDetails?.submit ?? submit}
              </button>
            </div>
          </dialog>
        )}
        {result.error && !result.fields && (
          <p
            className="action-alert"
            role="alert"
            ref={externalSubmit ? externalError : undefined}
            tabIndex={externalSubmit ? -1 : undefined}
          >
            {result.error}
          </p>
        )}
        {result.reload && (
          <button
            type="button"
            className="action-button action-secondary"
            onClick={() =>
              start(async () => {
                original.current = null;
                router.refresh();
                setResult({
                  message: destructive
                    ? 'Проверьте данные перед удалением.'
                    : 'Проверьте заполненные поля перед повторным сохранением.',
                });
              })
            }
          >
            Загрузить актуальные данные
          </button>
        )}
        {result.message && (
          <p className="action-message" role="status">
            <Check size={17} aria-hidden />
            {result.message}
          </p>
        )}
        {result.copy && (
          <div className="action-copy">
            <input
              readOnly
              aria-label="Код или ссылка для клиента"
              value={
                result.copy.startsWith('/')
                  ? window.location.origin + result.copy
                  : result.copy
              }
              onFocus={(event) => event.currentTarget.select()}
            />
            <button
              type="button"
              className="action-button action-secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    result.copy?.startsWith('/')
                      ? window.location.origin + result.copy
                      : (result.copy ?? '')
                  );
                  setCopied(true);
                } catch {
                  setCopied(false);
                  setResult((previous) => ({
                    ...previous,
                    error:
                      'Не удалось скопировать. Выделите и скопируйте ссылку вручную.',
                  }));
                }
              }}
            >
              <Copy size={16} aria-hidden />
              {copied ? 'Скопировано' : 'Копировать'}
            </button>
          </div>
        )}
      </form>
      {protectChanges && !group && <LeaveFormDialog navigation={navigation} />}
    </>
  );
}

export function ActionField({
  label,
  name,
  type = 'text',
  initial,
  required,
  options,
  hint,
  maxLength,
  placeholder,
  min,
  max,
  step,
  readOnly,
  onChange,
  autoComplete,
  inputMode,
  spellCheck,
}: {
  label: string;
  name: string;
  type?: string;
  initial?: string | number | null;
  required?: boolean;
  options?: { value: string | number; label: string }[];
  hint?: ReactNode;
  maxLength?: number;
  placeholder?: string;
  min?: string;
  max?: string;
  step?: string;
  readOnly?: boolean;
  onChange?: ChangeEventHandler<HTMLInputElement | HTMLSelectElement>;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  spellCheck?: boolean;
}) {
  const id = useId();
  const error = useActionFieldError(name);
  const phoneMask = useMaskito({
    options: type === 'tel' ? phoneMaskOptions : null,
  });
  const describedBy =
    [hint && id + '-hint', error && id + '-error'].filter(Boolean).join(' ') ||
    undefined;
  const props = {
    name,
    id,
    required,
    defaultValue: initial ?? '',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };
  return (
    <div className="action-field">
      <label htmlFor={id}>
        {label}
        {required && ' *'}
      </label>
      {options ? (
        <select {...props} onChange={onChange}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea
          {...props}
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete={autoComplete ?? 'off'}
          spellCheck={spellCheck}
        />
      ) : (
        <input
          {...props}
          ref={type === 'tel' ? phoneMask : undefined}
          type={type}
          pattern={type === 'tel' ? phoneInputPattern : undefined}
          maxLength={maxLength}
          placeholder={
            placeholder ?? (type === 'tel' ? phoneInputPlaceholder : undefined)
          }
          min={min}
          max={max}
          step={step}
          readOnly={readOnly}
          autoComplete={autoComplete ?? (type === 'tel' ? 'tel' : 'off')}
          inputMode={inputMode}
          spellCheck={spellCheck ?? (type === 'email' ? false : undefined)}
          onChange={onChange}
        />
      )}
      {hint && <small id={id + '-hint'}>{hint}</small>}
      {error && (
        <p className="action-alert" id={id + '-error'} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function HiddenFields({
  fields,
}: {
  fields: Record<string, string | number | undefined | null>;
}) {
  return Object.entries(fields).map(([name, value]) =>
    value == null ? null : (
      <input key={name} type="hidden" name={name} value={value} />
    )
  );
}
