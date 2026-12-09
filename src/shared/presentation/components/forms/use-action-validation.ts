import {
  createContext,
  useContext,
  useRef,
  type FocusEvent,
  type FormEvent,
} from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import type { ZodType } from 'zod';

export type ActionValidator = (data: FormData) => ZodType | undefined;
export type ActionFieldDependencies = Readonly<
  Record<string, readonly string[]>
>;

export const actionFieldErrors = createContext<FieldErrors>({});

export function useActionFieldError(name: string) {
  const message = useContext(actionFieldErrors)[name]?.message;
  return typeof message === 'string' ? message : undefined;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function controlName(target: EventTarget | null) {
  if (!(target instanceof Element)) return undefined;
  const field = target.closest(
    '[data-action-field], input[name], select[name], textarea[name]'
  );
  if (field?.hasAttribute('data-action-ignore')) return undefined;
  return (
    field?.getAttribute('data-action-field') ??
    field?.getAttribute('name') ??
    undefined
  );
}

function controls(form: HTMLFormElement) {
  return Array.from(
    form.querySelectorAll<Control>(
      'input:not([type=hidden]):not([aria-hidden=true]), select, textarea, [data-action-field]'
    )
  );
}

export function focusInvalidActionField(
  form: HTMLFormElement,
  errors: FieldErrors
) {
  const field = controls(form).find((control) => {
    const name = controlName(control);
    return (
      name &&
      Object.hasOwn(errors, name) &&
      (control.getClientRects().length > 0 ||
        control.closest('details:not([open])'))
    );
  });
  for (
    let details = field?.closest<HTMLDetailsElement>('details:not([open])');
    details;
    details = details.closest<HTMLDetailsElement>('details:not([open])')
  ) {
    details.open = true;
  }
  field?.focus();
  return Boolean(field);
}

export function hasActionField(form: HTMLFormElement | null, name: string) {
  return Boolean(
    form && controls(form).some((control) => controlName(control) === name)
  );
}

function inputError(control: Control) {
  if (!control.willValidate || control.validity.valid) return undefined;
  const state = control.validity;
  if (state.customError) return control.validationMessage;
  if (state.valueMissing) return 'Заполните это поле.';
  if (state.rangeUnderflow && 'min' in control)
    return `Укажите значение от ${control.min}.`;
  if (state.rangeOverflow && 'max' in control)
    return `Укажите значение до ${control.max}.`;
  if (state.tooLong && 'maxLength' in control)
    return `Сократите до ${control.maxLength} символов.`;
  return 'Проверьте формат значения.';
}

export function useActionValidation(
  validate?: ActionValidator,
  fieldDependencies?: ActionFieldDependencies
) {
  const formRef = useRef<HTMLFormElement>(null);
  const {
    formState: { errors, isSubmitting },
    clearErrors,
    getFieldState,
    handleSubmit,
    setError,
    trigger,
  } = useForm({
    shouldFocusError: false,
    resolver: () => {
      const form = formRef.current;
      if (!form) return { values: {}, errors: {} };
      const data = new FormData(form);
      const values = Object.fromEntries(data);
      const result = validate?.(data)?.safeParse(values);
      const issues = new Map<string, { type: string; message: string }>();
      for (const issue of result?.error?.issues ?? []) {
        const name = String(issue.path[0] ?? 'root');
        if (!issues.has(name))
          issues.set(name, {
            type: issue.code,
            message: /^[A-Z]/.test(issue.message)
              ? 'Проверьте значение поля.'
              : issue.message,
          });
      }
      if (validate) {
        for (const control of controls(form)) {
          const name = controlName(control);
          const message = name && inputError(control);
          // The visible date input supplies a more precise error than its empty picker value.
          if (
            name &&
            message &&
            (!issues.has(name) || control.validity.customError)
          )
            issues.set(name, { type: 'input', message });
        }
      }
      return issues.size
        ? { values: {}, errors: Object.fromEntries(issues) }
        : { values, errors: {} };
    },
  });

  function onBlur(event: FocusEvent<HTMLFormElement>) {
    const name = controlName(event.target);
    if (!validate || !name) return;
    const target = event.target;
    const value =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement
        ? target.value
        : new FormData(event.currentTarget).get(name);
    if (value || getFieldState(name).invalid) void trigger(name);
  }

  function onInput(event: FormEvent<HTMLFormElement>) {
    const name = controlName(event.target);
    if (!name) return;
    if (validate) {
      const fields = Object.keys(errors).filter(
        (field) =>
          field === name ||
          errors[field]?.type !== 'server' ||
          fieldDependencies?.[name]?.includes(field)
      );
      if (fields.length) void trigger(fields);
    } else if (getFieldState(name).error?.type === 'server') clearErrors(name);
  }

  return {
    formRef,
    errors,
    isSubmitting,
    clearErrors,
    setError,
    handleSubmit,
    onBlur,
    onInput,
  };
}
