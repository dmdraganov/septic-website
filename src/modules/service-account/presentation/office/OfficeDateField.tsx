'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { useActionFieldError } from '@/shared/presentation/components/forms/ActionForm';
import {
  officeDateInputError,
  parseOfficeDate,
} from '../../domain/office-date';

function parseValue(value: string, withTime: boolean) {
  if (!withTime) return parseOfficeDate(value);

  const match = /^(.{10})[T ]((?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value.trim());
  const day = parseOfficeDate(match?.[1]);
  if (day && match) return day + 'T' + match[2];
}

function displayValue(value: string) {
  const [day, time] = value.split('T');
  const date = day.split('-').reverse().join('.');
  return time ? date + ' ' + time : date;
}

function validationMessage(
  raw: string,
  value: string | undefined,
  {
    withTime,
    min,
    max,
    required,
  }: {
    withTime: boolean;
    min: string;
    max: string;
    required?: boolean;
  }
) {
  const day = value?.slice(0, 10);
  if (!day) {
    const text = raw.trim();
    if (!text) return required ? 'Заполните это поле.' : '';
    const dateError = officeDateInputError(withTime ? text.slice(0, 10) : text);
    return dateError ?? 'Введите время в формате ЧЧ:ММ от 00:00 до 23:59.';
  }
  if (day && day < min)
    return 'Укажите дату не раньше ' + displayValue(min) + '.';
  if (day && day > max)
    return 'Укажите дату не позже ' + displayValue(max) + '.';
  return '';
}

export function OfficeDateField({
  name,
  label,
  initial = '',
  error,
  hint,
  required,
  withTime = false,
  min = '1900-01-01',
  max = '9998-12-31',
  onDayChange,
}: {
  name: string;
  label: string;
  initial?: string | null;
  error?: string;
  hint?: string;
  required?: boolean;
  withTime?: boolean;
  min?: string;
  max?: string;
  onDayChange?: (day: string | undefined) => void;
}) {
  const id = useId();
  const textInput = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const fieldError = useActionFieldError(name);
  const serverMessage = error ?? fieldError;
  const format = withTime ? 'ДД.ММ.ГГГГ ЧЧ:ММ' : 'ДД.ММ.ГГГГ';
  const parsed = parseValue(initial ?? '', withTime);
  const validation = { withTime, min, max, required };
  const initialError = initial?.trim()
    ? validationMessage(initial, parsed, validation)
    : '';
  const [editedInitial, setEditedInitial] = useState<string | null>();
  const message =
    fieldError ||
    (editedInitial !== initial ? serverMessage || initialError : '');

  useEffect(() => {
    const input = textInput.current;
    if (!input) return;
    input.setCustomValidity(initialError);

    function resetValidity() {
      setEditedInitial(undefined);
      // The reset event fires before the browser restores the input values.
      queueMicrotask(() => input?.setCustomValidity(initialError));
    }

    const form = input.form;
    form?.addEventListener('reset', resetValidity);
    return () => form?.removeEventListener('reset', resetValidity);
  }, [initial, initialError]);

  useEffect(() => {
    if (error) textInput.current?.focus();
  }, [error, initial]);

  function syncValue(input: HTMLInputElement) {
    const value = parseValue(input.value, withTime);
    const invalid = validationMessage(input.value, value, validation);
    input.setCustomValidity(invalid);
    setEditedInitial(initial);
    const submitted = invalid ? '' : (value ?? '');
    if (picker.current && picker.current.value !== submitted)
      picker.current.value = submitted;
    if (onDayChange) {
      const day = parseOfficeDate(input.value.trim().slice(0, 10));
      onDayChange(day && day >= min && day <= max ? day : undefined);
    }
  }

  return (
    <div className="action-field office-date-field">
      <label htmlFor={id}>
        {label}
        {required && ' *'}
      </label>
      <div className="office-date-control" key={initial}>
        <input
          ref={textInput}
          id={id}
          data-action-field={name}
          type="text"
          autoComplete="off"
          required={required}
          maxLength={withTime ? 16 : 10}
          spellCheck={false}
          placeholder={format}
          aria-invalid={message ? true : undefined}
          aria-describedby={[
            id + '-format',
            hint && id + '-hint',
            message && id + '-error',
          ]
            .filter(Boolean)
            .join(' ')}
          defaultValue={parsed ? displayValue(parsed) : (initial ?? '')}
          onInput={(event) => syncValue(event.currentTarget)}
          onBlur={(event) => {
            const input = event.currentTarget;
            const value = parseValue(input.value, withTime);
            const invalid = validationMessage(input.value, value, validation);
            input.setCustomValidity(invalid);
            if (value) input.value = displayValue(value);
          }}
        />
        <button
          type="button"
          aria-label={'Выбрать дату. ' + label}
          onClick={() => {
            try {
              picker.current?.showPicker();
            } catch {
              textInput.current?.focus();
            }
          }}
        >
          <CalendarDays size={20} aria-hidden />
        </button>
        <input
          ref={picker}
          name={name}
          type={withTime ? 'datetime-local' : 'date'}
          defaultValue={initialError ? '' : (parsed ?? '')}
          min={withTime ? min + 'T00:00' : min}
          max={withTime ? max + 'T23:59' : max}
          className="office-date-native"
          aria-hidden
          tabIndex={-1}
          onInput={({ currentTarget }) => {
            if (!textInput.current) return;
            textInput.current.value = currentTarget.value
              ? displayValue(currentTarget.value)
              : '';
            syncValue(textInput.current);
          }}
        />
      </div>
      <small id={id + '-format'} className="sr-only">
        Формат: {format}
      </small>
      {hint && <small id={id + '-hint'}>{hint}</small>}
      {message && (
        <p className="action-alert" id={id + '-error'} role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
