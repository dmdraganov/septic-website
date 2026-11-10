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
import { CalendarDays, Check, Copy, LoaderCircle } from 'lucide-react';
import { parseOfficeDate } from '../../domain/office-date';
import type { OfficeAction, OfficeActionResult } from './action-state';

const errors = createContext<Record<string, string>>({});
const formGroup = createContext<((id: string, dirty: boolean) => void) | null>(
  null
);

export function OfficeFormGroup({ children }: { children: ReactNode }) {
  const [dirtyForms, setDirtyForms] = useState<ReadonlySet<string>>(new Set());
  const navigation = useUnsavedChangesGuard(dirtyForms.size > 0, () =>
    setDirtyForms(new Set())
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
      {children}
      <OfficeLeaveDialog navigation={navigation} />
    </formGroup.Provider>
  );
}

function OfficeLeaveDialog({
  navigation,
}: {
  navigation: ReturnType<typeof useUnsavedChangesGuard>;
}) {
  return (
    <Modal
      open={navigation.isConfirming}
      onClose={navigation.cancelNavigation}
      title="Несохранённые изменения"
    >
      <div className="office-leave">
        <h2>Уйти без сохранения?</h2>
        <p>Несохранённые данные на этой странице будут потеряны.</p>
        <div className="office-actions">
          <button
            type="button"
            data-initial-focus
            className="office-button office-secondary"
            onClick={navigation.cancelNavigation}
          >
            Остаться
          </button>
          <button
            type="button"
            className="office-button"
            onClick={navigation.confirmNavigation}
          >
            Уйти без сохранения
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function useOfficeFieldError(name: string) {
  return useContext(errors)[name];
}

export function OfficeForm({
  action,
  children,
  submit,
  inline = false,
  secondary = false,
  confirmation,
  protectChanges = false,
  resetOnSuccess = false,
  submitDisabled = false,
}: {
  action: OfficeAction;
  children?: ReactNode;
  submit: string;
  inline?: boolean;
  secondary?: boolean;
  confirmation?: string;
  protectChanges?: boolean;
  resetOnSuccess?: boolean;
  submitDisabled?: boolean;
}) {
  const router = useRouter();
  const group = useContext(formGroup);
  const formId = useId();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<OfficeActionResult>({});
  const [copied, setCopied] = useState(false);
  const [dirty, setDirty] = useState(false);
  const navigation = useUnsavedChangesGuard(
    !group && protectChanges && dirty,
    () => setDirty(false)
  );
  const formRef = useRef<HTMLFormElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const savedData = useRef<FormData | null>(null);
  const original = useRef<FormData | null>(null);

  function rememberSnapshot(form: HTMLFormElement) {
    original.current ??= new FormData(form);
  }

  function markDirty(value: boolean) {
    if (!protectChanges) return;
    if (group) group(formId, value);
    else setDirty(value);
  }

  useEffect(() => () => group?.(formId, false), [group, formId]);

  useEffect(() => {
    const first = Object.keys(result.fields ?? {})[0];
    if (pending || !first) return;
    formRef.current
      ?.querySelector<HTMLElement>(
        '[name="' + CSS.escape(first) + '"]:not([type=hidden])'
      )
      ?.focus();
  }, [pending, result.fields]);

  function send(data: FormData) {
    for (const name of [
      'revision',
      'version',
      'visitId',
      'key',
      'consentVersionId',
    ]) {
      if (!original.current) break;
      const value = original.current.get(name);
      if (typeof value === 'string') data.set(name, value);
      else data.delete(name);
    }
    setResult({});
    setCopied(false);
    start(async () => {
      try {
        const response = await action(data);
        setResult(response);
        if (response.error) return;
        original.current = null;
        markDirty(false);
        if (resetOnSuccess) formRef.current?.reset();
        if (response.href) router.push(response.href);
        router.refresh();
      } catch {
        setResult({ error: 'Связь прервалась. Повторите попытку.' });
      }
    });
  }

  return (
    <>
      <form
        ref={formRef}
        onInput={(event) => {
          rememberSnapshot(event.currentTarget);
          markDirty(true);
        }}
        className={inline ? 'office-form office-form-inline' : 'office-form'}
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          if (pending || submitDisabled) return;
          const form = event.currentTarget;
          rememberSnapshot(form);
          const data = new FormData(form);
          if (confirmation && dialog.current) {
            savedData.current = data;
            dialog.current.showModal();
          } else send(data);
        }}
      >
        <errors.Provider value={result.fields ?? {}}>
          <fieldset disabled={pending}>
            {children}
            <button
              type="submit"
              disabled={submitDisabled}
              className={
                secondary ? 'office-button office-secondary' : 'office-button'
              }
            >
              {pending && (
                <LoaderCircle
                  size={18}
                  className="loading-spinner"
                  aria-hidden
                />
              )}
              {pending ? 'Сохраняем…' : submit}
            </button>
          </fieldset>
        </errors.Provider>
        {confirmation && (
          <dialog ref={dialog} className="office-confirm" aria-label={submit}>
            <p>{confirmation}</p>
            <div className="office-actions">
              <button
                type="button"
                className="office-button office-secondary"
                autoFocus
                onClick={() => dialog.current?.close()}
              >
                Вернуться
              </button>
              <button
                type="button"
                className="office-button"
                onClick={() => {
                  dialog.current?.close();
                  if (savedData.current) send(savedData.current);
                }}
              >
                {submit}
              </button>
            </div>
          </dialog>
        )}
        {result.error && !result.fields && (
          <p className="office-alert" role="alert">
            {result.error}
          </p>
        )}
        {result.reload && (
          <button
            type="button"
            className="office-button office-secondary"
            onClick={() =>
              start(async () => {
                original.current = null;
                router.refresh();
                setResult({
                  message:
                    'Проверьте заполненные поля перед повторным сохранением.',
                });
              })
            }
          >
            Загрузить актуальные данные
          </button>
        )}
        {result.fields && (
          <span className="sr-only" role="alert">
            {result.error}
          </span>
        )}
        {result.message && (
          <p className="office-message" role="status">
            <Check size={17} aria-hidden />
            {result.message}
          </p>
        )}
        {result.copy && (
          <div className="office-copy">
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
              className="office-button office-secondary"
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
                }
              }}
            >
              <Copy size={16} aria-hidden />
              {copied ? 'Скопировано' : 'Копировать'}
            </button>
          </div>
        )}
      </form>
      {protectChanges && !group && (
        <OfficeLeaveDialog navigation={navigation} />
      )}
    </>
  );
}

export function Field({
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
}: {
  label: string;
  name: string;
  type?: string;
  initial?: string | number | null;
  required?: boolean;
  options?: { value: string | number; label: string }[];
  hint?: string;
  maxLength?: number;
  placeholder?: string;
  min?: string;
  max?: string;
  step?: string;
  readOnly?: boolean;
  onChange?: ChangeEventHandler<HTMLInputElement | HTMLSelectElement>;
}) {
  const id = useId();
  const error = useOfficeFieldError(name);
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
    <div className="office-field">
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
        <textarea {...props} maxLength={maxLength} placeholder={placeholder} />
      ) : (
        <input
          {...props}
          type={type}
          maxLength={maxLength}
          placeholder={placeholder}
          min={min}
          max={max}
          step={step}
          readOnly={readOnly}
          onChange={onChange}
        />
      )}
      {hint && <small id={id + '-hint'}>{hint}</small>}
      {error && (
        <p className="office-alert" id={id + '-error'}>
          {error}
        </p>
      )}
    </div>
  );
}

export function OfficeDateField({
  name,
  label,
  initial,
}: {
  name: string;
  label: string;
  initial: string;
}) {
  const id = useId();
  const textInput = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [showNativeInput, setShowNativeInput] = useState(false);
  return (
    <div className="office-field office-date-field">
      <label htmlFor={id}>{label}</label>
      <div className="office-date-control">
        <input
          key={initial}
          ref={textInput}
          id={id}
          name={name}
          type="text"
          autoComplete="off"
          maxLength={10}
          placeholder="ДД.ММ.ГГГГ"
          aria-describedby={id + '-format'}
          defaultValue={initial.split('-').reverse().join('.')}
          onChange={({ currentTarget: input }) => {
            input.setCustomValidity(
              input.value && !parseOfficeDate(input.value)
                ? 'Введите дату в формате ДД.ММ.ГГГГ.'
                : ''
            );
          }}
        />
        <button
          type="button"
          aria-label={'Выбрать дату. ' + label}
          onClick={() => {
            if (!picker.current) return;
            picker.current.value =
              parseOfficeDate(textInput.current?.value) ?? '';
            try {
              picker.current.showPicker();
            } catch {
              setShowNativeInput((visible) => !visible);
            }
          }}
        >
          <CalendarDays size={18} aria-hidden />
        </button>
        <input
          ref={picker}
          type="date"
          min="1900-01-01"
          max="9998-12-31"
          className="office-date-native"
          data-visible={showNativeInput}
          aria-label={'Календарь. ' + label}
          aria-hidden={!showNativeInput}
          tabIndex={showNativeInput ? 0 : -1}
          onChange={({ currentTarget }) => {
            const selected = parseOfficeDate(currentTarget.value);
            if (!selected || !textInput.current) return;
            textInput.current.value = selected.split('-').reverse().join('.');
            textInput.current.setCustomValidity('');
            if (showNativeInput) textInput.current.focus();
            setShowNativeInput(false);
          }}
        />
      </div>
      <small id={id + '-format'} className="sr-only">
        Формат даты: ДД.ММ.ГГГГ
      </small>
    </div>
  );
}

export function Hidden({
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
