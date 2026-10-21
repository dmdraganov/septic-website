'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  emptyDraft,
  hasDraftChanges,
  topics,
  validateDraft,
  type Draft,
} from '../data/validation';
import { Modal } from './Modal';
import { ConsentField } from './ConsentField';
import {
  FormFeedback,
  FormField,
  FormResult,
  ModelSelect,
  SubmitButton,
} from './Form';

interface EnquiryContextValue {
  draft: Draft;
  setDraft: (draft: Draft) => void;
  openEnquiry: (topic?: string, model?: string) => void;
  closeEnquiry: () => void;
  complete: () => void;
  setExtraDirty: (dirty: boolean) => void;
  resetVersion: number;
  status: 'idle' | 'submitting' | 'success';
  submitEnquiry: () => void;
}
const EnquiryContext = createContext<EnquiryContextValue | null>(null);
export function useEnquiry() {
  const value = useContext(EnquiryContext);
  if (!value) throw new Error('EnquiryProvider is required');
  return value;
}

export function EnquiryProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({ ...emptyDraft });
  const [open, setOpen] = useState(false);
  const [extraDirty, setExtraDirty] = useState(false);
  const [external, setExternal] = useState<string | null>(null);
  const [edited, setEdited] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>(
    'idle'
  );
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current);
    },
    []
  );
  const allowExit = useRef(false);
  const dirty = hasDraftChanges(draft) || edited || extraDirty;
  useEffect(() => {
    if (!dirty) return;
    allowExit.current = false;
    const unload = (event: BeforeUnloadEvent) => {
      if (allowExit.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const intercept = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
        'a[href]'
      );
      if (
        !link ||
        event.defaultPrevented ||
        link.target === '_blank' ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      const href = link.href;
      if (link.hasAttribute('download')) return;
      const destination = new URL(href);
      if (
        destination.origin === window.location.origin &&
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search
      )
        return;
      event.preventDefault();
      setExternal(href);
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', intercept, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', intercept, true);
    };
  }, [dirty]);
  const close = () => {
    setOpen(false);
    if (status === 'success') setStatus('idle');
  };
  const stay = () => {
    setExternal(null);
  };
  const leave = () => {
    allowExit.current = true;
    if (pending.current) clearTimeout(pending.current);
    setStatus('idle');
    setResetVersion((version) => version + 1);
    setDraft({ ...emptyDraft });
    setEdited(false);
    setExtraDirty(false);
    setOpen(false);
    if (external) {
      const destination = new URL(external);
      if (destination.origin === window.location.origin) {
        router.push(
          destination.pathname + destination.search + destination.hash
        );
      } else {
        window.location.assign(external);
      }
      setExternal(null);
    }
  };
  const title =
    draft.topic === 'Монтаж'
      ? 'Заказать монтаж'
      : draft.topic === 'Обслуживание'
        ? 'Заказать обслуживание'
        : draft.model
          ? 'Оставить заявку'
          : 'Подобрать септик';
  return (
    <EnquiryContext.Provider
      value={{
        draft,
        setDraft: (next) => {
          setDraft(next);
          setEdited(true);
        },
        openEnquiry: (topic = 'Подбор септика', model = '') => {
          if (status === 'submitting') {
            setOpen(true);
            return;
          }
          setStatus('idle');
          setDraft((current) => ({ ...current, topic, model }));
          setOpen(true);
        },
        closeEnquiry: close,
        complete: () => {
          setStatus('idle');
          setResetVersion((version) => version + 1);
          setDraft({ ...emptyDraft });
          setEdited(false);
          close();
        },
        setExtraDirty,
        resetVersion,
        status,
        submitEnquiry: () => {
          if (status !== 'idle') return;
          setStatus('submitting');
          // UI prototype only. Replace the delay with the backend request;
          // clear the draft only after the server confirms persistence.
          pending.current = setTimeout(() => {
            pending.current = null;
            setDraft({ ...emptyDraft });
            setEdited(false);
            setResetVersion((version) => version + 1);
            setStatus('success');
          }, 800);
        },
      }}
    >
      {children}
      <Modal
        open={open}
        onClose={close}
        title={status === 'success' ? 'Заявка отправлена' : title}
        descriptionId={status === 'success' ? undefined : 'enquiry-description'}
        className={status === 'success' ? 'enquiry-success-modal' : ''}
      >
        {status !== 'success' ? (
          <>
            <h2 tabIndex={-1} data-initial-focus>
              {title}
            </h2>
            <p className="muted" id="enquiry-description">
              Расскажите немного о задаче — это поможет подобрать решение.
            </p>
          </>
        ) : null}
        <EnquiryForm inDialog />
      </Modal>
      <Modal
        open={Boolean(external)}
        onClose={stay}
        title="Уйти без отправки?"
        className="compact-modal"
      >
        <h2 tabIndex={-1} data-initial-focus>
          Уйти без отправки?
        </h2>
        <p className="muted">
          В форме остались изменения. При переходе черновик будет удалён.
        </p>
        <div className="button-row">
          <button className="button" onClick={stay}>
            Остаться
          </button>
          <button className="button secondary" onClick={leave}>
            Уйти без отправки
          </button>
        </div>
      </Modal>
    </EnquiryContext.Provider>
  );
}

export function EnquiryForm({ inDialog = false }: { inDialog?: boolean }) {
  const { resetVersion } = useEnquiry();
  return <EnquiryFields key={resetVersion} inDialog={inDialog} />;
}

function EnquiryFields({ inDialog }: { inDialog: boolean }) {
  const { draft, setDraft, complete, status, submitEnquiry } = useEnquiry();
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState('');
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>(
    {}
  );
  const [touched, setTouched] = useState<Set<keyof Draft>>(new Set());
  const [validationMessage, setValidationMessage] = useState('');
  const resultHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (status === 'success') resultHeading.current?.focus();
  }, [status]);
  function change(key: keyof Draft, value: string) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    if (touched.has(key)) {
      const error = validateDraft(next)[key];
      setErrors((current) => ({ ...current, [key]: error }));
      setValidationMessage(error ?? '');
    }
  }
  function blur(key: keyof Draft) {
    if (!draft[key] && !touched.has(key)) return;
    setTouched((current) => new Set(current).add(key));
    const error = validateDraft(draft)[key];
    setErrors((current) => ({ ...current, [key]: error }));
    setValidationMessage(error ?? '');
  }
  if (status === 'success') {
    return (
      <FormResult
        title="Заявка отправлена"
        heading={inDialog ? 'h2' : 'h3'}
        headingRef={resultHeading}
        announce
      >
        <p>Мы свяжемся с вами по указанному телефону и обсудим вашу задачу.</p>
        <button
          className="button wide"
          onClick={() => {
            complete();
            if (!inDialog)
              requestAnimationFrame(() =>
                document
                  .getElementById('main-content')
                  ?.focus({ preventScroll: true })
              );
          }}
        >
          Вернуться на сайт
        </button>
      </FormResult>
    );
  }
  function inputProps(key: keyof Draft) {
    return {
      id: `${id}-${key}`,
      name: key,
      value: draft[key],
      onChange: (
        event: React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >
      ) => change(key, event.target.value),
      onBlur: () => blur(key),
      'aria-invalid': Boolean(errors[key]),
      'aria-describedby':
        [
          key === 'town' ? `${id}-town-help` : '',
          errors[key] ? `${id}-${key}-error` : '',
        ]
          .filter(Boolean)
          .join(' ') || undefined,
    };
  }
  return (
    <form
      ref={form}
      className="enquiry-form"
      noValidate
      aria-busy={status === 'submitting'}
      onSubmit={(event) => {
        event.preventDefault();
        if (status !== 'idle') return;
        setValidationMessage('');
        const checked = validateDraft(draft);
        setConsentError(
          consent ? '' : 'Дайте согласие на обработку персональных данных'
        );
        setErrors(checked);
        setTouched(new Set(Object.keys(draft) as (keyof Draft)[]));
        const first = Object.keys(checked)[0];
        if (first) {
          form.current
            ?.querySelector<HTMLElement>(`[name="${first}"]`)
            ?.focus();
          return;
        }
        if (!consent) {
          form.current?.querySelector<HTMLElement>('[name="consent"]')?.focus();
          return;
        }
        submitEnquiry();
      }}
    >
      <FormFeedback message={validationMessage} />
      <fieldset className="enquiry-fields" disabled={status === 'submitting'}>
        <div className="form-grid">
          <FormField id={`${id}-name`} label="Ваше имя *" error={errors.name}>
            <input
              {...inputProps('name')}
              autoComplete="given-name"
              placeholder="Например, Александр…"
              required
            />
          </FormField>
          <FormField id={`${id}-phone`} label="Телефон *" error={errors.phone}>
            <input
              {...inputProps('phone')}
              type="tel"
              autoComplete="tel"
              placeholder="+7 999 123 45 67…"
              required
            />
          </FormField>
        </div>
        <FormField
          id={`${id}-town`}
          label="Населённый пункт *"
          error={errors.town}
        >
          <input
            {...inputProps('town')}
            autoComplete="address-level2"
            placeholder="Например, Истра…"
            required
          />
          <span id={`${id}-town-help`} className="caption">
            Где планируется установка или обслуживание
          </span>
        </FormField>
        <FormField
          id={`${id}-topic`}
          label="Тема обращения *"
          error={errors.topic}
        >
          <select {...inputProps('topic')} required>
            {topics.map((topic) => (
              <option key={topic}>{topic}</option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-model`} label="Модель">
          <ModelSelect {...inputProps('model')} />
        </FormField>
        <FormField id={`${id}-comment`} label="Комментарий">
          <textarea
            {...inputProps('comment')}
            placeholder="Например, дом для 4 человек, проживание по выходным…"
            autoComplete="off"
            rows={4}
          />
        </FormField>
        <ConsentField
          checked={consent}
          onChange={(checked) => {
            setConsent(checked);
            if (checked) setConsentError('');
          }}
          error={consentError}
        />
        <SubmitButton submitting={status === 'submitting'}>
          Отправить заявку
        </SubmitButton>
      </fieldset>
    </form>
  );
}
