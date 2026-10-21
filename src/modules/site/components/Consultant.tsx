'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import {
  ArrowUp,
  Check,
  ChevronRight,
  ClipboardList,
  HardHat,
  Headset,
  MessageCircle,
  RotateCcw,
  Users,
  Waves,
  Wrench,
} from 'lucide-react';
import { availableProducts, formatPrice, type Product } from '../data/site';
import {
  consultantReply,
  profileLabels,
  profileSummary,
  startChoices,
  type Choice,
  type Profile,
  type Step,
} from '../data/consultant';
import { useEnquiry } from './Enquiry';
import { Modal } from './Modal';
import './consultant.css';
import { formatSpec } from '../data/format';

type Message = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  profile?: Profile;
};
const ConsultantContext = createContext<{
  openConsultant: (product?: Product, trigger?: HTMLElement) => void;
} | null>(null);

export function useConsultant() {
  const value = useContext(ConsultantContext);
  if (!value) throw new Error('ConsultantProvider is required');
  return value;
}

export function ConsultantProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const invitation = pathname.startsWith('/reviews/invite/');
  const { draft, setDraft, openEnquiry } = useEnquiry();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [profile, setProfile] = useState<Profile>({});
  const [step, setStep] = useState<Step>('start');
  const [choices, setChoices] = useState<Choice[]>(startChoices);
  const [topic, setTopic] = useState('Подбор септика');
  const [model, setModel] = useState<Product | undefined>();
  const [confirmReset, setConfirmReset] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [pendingHandoff, setPendingHandoff] = useState<{
    topic: string;
    model: string;
  } | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const resetTrigger = useRef<HTMLButtonElement>(null);
  const resetCancel = useRef<HTMLButtonElement>(null);
  const wasConfirmingReset = useRef(false);
  const sequence = useRef(0);
  const lastHandoff = useRef('');
  const returnFocus = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  const currentProduct = availableProducts.find(
    (product) => pathname === `/products/${product.slug}`
  );

  useEffect(() => {
    if (open && confirmReset)
      resetCancel.current?.focus({ preventScroll: true });
    else if (open && wasConfirmingReset.current)
      resetTrigger.current?.focus({ preventScroll: true });
    wasConfirmingReset.current = confirmReset;
  }, [open, confirmReset]);

  useEffect(() => {
    if (
      !open &&
      wasOpen.current &&
      !pendingHandoff &&
      returnFocus.current?.isConnected
    )
      returnFocus.current.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open, pendingHandoff]);

  useEffect(() => {
    if (open || !pendingHandoff) return;
    // Open the next native dialog after the chat has released its focus lock.
    const frame = requestAnimationFrame(() => {
      launcher.current?.focus({ preventScroll: true });
      openEnquiry(pendingHandoff.topic, pendingHandoff.model);
      setPendingHandoff(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, pendingHandoff, openEnquiry]);

  useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    const resize = () => {
      const dialog = panel.current?.closest('dialog');
      dialog?.style.setProperty(
        '--chat-viewport',
        `${viewport?.height ?? window.innerHeight}px`
      );
      dialog?.style.setProperty(
        '--chat-offset',
        `${viewport?.offsetTop ?? 0}px`
      );
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
    };
  }, [open]);

  useEffect(() => {
    if (open && scroll.current)
      scroll.current.scrollTop = messages.length
        ? scroll.current.scrollHeight
        : 0;
  }, [open, messages]);

  const append = (role: Message['role'], text: string, summary?: Profile) => ({
    id: ++sequence.current,
    role,
    text,
    profile: summary,
  });
  const openConsultant = (product?: Product, trigger?: HTMLElement) => {
    if (!open) returnFocus.current = trigger ?? launcher.current;
    setConfirmReset(false);
    setOpen(true);
    if (product) {
      setModel(product);
      setTopic('Покупка септика');
      const text = `${product.name}. Пользователи — ${formatSpec(product.users, 'человек') ?? 'уточняется'}. Производительность — ${formatSpec(product.capacity, 'м³/сутки') ?? 'уточняется'}, отвод — ${formatSpec(product.drainage)?.toLowerCase() ?? 'уточняется'}.\n\nОборудование: ${formatPrice(product.price)}, без доставки и монтажа. Чтобы проверить, подходит ли модель, нужно учесть условия участка.`;
      const question = append('user', `Расскажите о модели ${product.name}`);
      const answer = append('assistant', text);
      setMessages((current) => [...current, question, answer]);
      setChoices([
        { label: 'Проверить условия участка', value: 'selection' },
        { label: 'Что учесть при монтаже?', value: 'installation' },
      ]);
      setAnnouncement(text);
    }
  };
  const send = (value: string, label = value) => {
    if (!value.trim()) return;
    const result = consultantReply(value, step, profile, topic);
    const question = append('user', label.trim());
    const answer = append(
      'assistant',
      result.text,
      result.summary ? { ...result.profile } : undefined
    );
    setMessages((current) => [...current, question, answer]);
    setProfile(result.profile);
    setStep(result.step);
    setChoices(result.choices);
    setTopic(result.topic);
    setInput('');
    setAnnouncement(result.text);
    if (window.matchMedia('(min-width: 768px)').matches) field.current?.focus();
    else if (document.activeElement !== field.current)
      scroll.current?.focus({ preventScroll: true });
  };
  const reset = () => {
    setMessages([]);
    setInput('');
    setProfile({});
    setStep('start');
    setChoices(startChoices);
    setModel(undefined);
    setTopic('Подбор септика');
    setConfirmReset(false);
    setAnnouncement('Новый диалог. Выберите тему или задайте вопрос.');
    requestAnimationFrame(() =>
      panel.current?.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    );
  };
  const handoff = () => {
    const summary = profileSummary(profile);
    const lastQuestion = [...messages]
      .reverse()
      .find((message) => message.role === 'user')?.text;
    const context = [
      'Обращение из ИИ-консультанта.',
      summary,
      lastQuestion ? `Последнее сообщение: ${lastQuestion}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    if (lastHandoff.current !== context || !draft.comment.includes(context)) {
      setDraft({
        ...draft,
        comment: [draft.comment, context].filter(Boolean).join('\n\n'),
      });
      lastHandoff.current = context;
    }
    setOpen(false);
    // The effect opens the enquiry after the chat's modal cleanup has run.
    setPendingHandoff({ topic, model: model?.name ?? draft.model });
  };

  return (
    <ConsultantContext.Provider value={{ openConsultant }}>
      {children}
      {!invitation && (
        <>
          <div className="consultant-dock">
            <button
              ref={launcher}
              className="consultant-launcher"
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={(event) =>
                openConsultant(undefined, event.currentTarget)
              }
            >
              <span className="consultant-launcher-icon">
                <MessageCircle size={24} aria-hidden="true" />
              </span>
              <span>
                <strong>ИИ-консультант</strong>
                <span>
                  {messages.length
                    ? 'Продолжить диалог'
                    : 'Помощь с выбором септика'}
                </span>
              </span>
            </button>
          </div>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Консультант по септикам"
            descriptionId="consultant-description"
            className="consultant-modal"
          >
            <div className="consultant-panel" ref={panel}>
              <header className="consultant-header">
                <span className="consultant-mark">
                  <Waves aria-hidden="true" />
                </span>
                <div>
                  <h2 tabIndex={-1} data-initial-focus>
                    Консультант по септикам
                  </h2>
                  <p id="consultant-description">ИИ-помощник в демо-режиме</p>
                </div>
              </header>
              {confirmReset ? (
                <div
                  className="consultant-reset-confirm"
                  role="group"
                  aria-label="Начать новый диалог?"
                >
                  <p>Удалить историю и начать новый диалог?</p>
                  <div>
                    <button
                      ref={resetCancel}
                      className="text-button"
                      onClick={() => setConfirmReset(false)}
                    >
                      Сохранить диалог
                    </button>
                    <button className="text-button" onClick={reset}>
                      Начать новый
                    </button>
                  </div>
                </div>
              ) : (
                <div className="consultant-toolbar">
                  <span>
                    {model
                      ? `О модели ${model.name}`
                      : 'Для вашего дома и участка'}
                  </span>
                  <button
                    ref={resetTrigger}
                    className="consultant-reset"
                    aria-hidden={messages.length === 0 && !input}
                    disabled={messages.length === 0 && !input}
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={20} aria-hidden="true" />
                    Начать заново
                  </button>
                </div>
              )}
              <div
                className="consultant-history"
                ref={scroll}
                role="region"
                aria-label="История диалога"
                tabIndex={0}
              >
                {!messages.length ? (
                  <div className="consultant-welcome">
                    <span className="consultant-welcome-icon">
                      <Waves size={24} aria-hidden="true" />
                    </span>
                    <h3>
                      Помогу разобраться
                      <br />с выбором септика
                    </h3>
                    <p>
                      Расскажите о доме и участке или выберите тему. Телефон не
                      нужен.
                    </p>
                    <div className="consultant-starters">
                      {currentProduct && (
                        <button onClick={() => openConsultant(currentProduct)}>
                          <ClipboardList size={20} aria-hidden="true" />
                          <span>Вопрос о модели {currentProduct.name}</span>
                          <ChevronRight size={20} aria-hidden="true" />
                        </button>
                      )}
                      {startChoices.map((choice, index) => {
                        const Icon = [Users, HardHat, Wrench][index];
                        return (
                          <button
                            key={choice.value}
                            onClick={() => send(choice.value, choice.label)}
                          >
                            <Icon size={20} aria-hidden="true" />
                            <span>{choice.label}</span>
                            <ChevronRight size={20} aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                    <p className="consultant-welcome-note">
                      Подбор модели и технические решения подтвердит специалист.
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="consultant-history-note">
                      Ответы подготовлены для демонстрации
                    </p>
                    {messages.map((message) => (
                      <article
                        key={message.id}
                        className={`consultant-message consultant-message-${message.role}`}
                        aria-label={
                          message.role === 'user' ? 'Вы' : 'ИИ-консультант'
                        }
                      >
                        {message.role === 'assistant' && (
                          <span className="consultant-message-author">
                            <Waves size={20} aria-hidden="true" />
                            ИИ-консультант
                          </span>
                        )}
                        <p>{message.text}</p>
                        {message.profile && (
                          <div className="consultant-summary">
                            <h3>
                              <ClipboardList size={20} aria-hidden="true" />
                              Условия вашего участка
                            </h3>
                            <dl>
                              {(
                                Object.entries(message.profile) as [
                                  keyof Profile,
                                  string,
                                ][]
                              ).map(([key, value]) => (
                                <div key={key}>
                                  <dt>{profileLabels[key]}</dt>
                                  <dd>{value}</dd>
                                </div>
                              ))}
                            </dl>
                            <p>
                              <Check size={20} aria-hidden="true" />
                              Можно перенести в заявку
                            </p>
                          </div>
                        )}
                      </article>
                    ))}
                    <div
                      className="consultant-choices"
                      role="group"
                      aria-label="Варианты ответа"
                    >
                      {choices.map((choice) => (
                        <button
                          key={choice.value}
                          onClick={() => send(choice.value, choice.label)}
                        >
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div
                className="sr-only"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                {announcement}
              </div>
              <footer className="consultant-footer">
                {messages.length > 0 && (
                  <button
                    className={`consultant-handoff ${step === 'done' ? 'consultant-handoff-primary' : ''}`}
                    onClick={handoff}
                  >
                    <Headset size={20} aria-hidden="true" />
                    Обсудить со специалистом
                  </button>
                )}
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    send(input);
                  }}
                >
                  <label htmlFor="consultant-question">Ваш вопрос</label>
                  <div className="consultant-composer">
                    <textarea
                      ref={field}
                      id="consultant-question"
                      name="consultant-question"
                      autoComplete="off"
                      rows={2}
                      value={input}
                      placeholder="Например, что учесть при монтаже…"
                      onChange={(event) => setInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === 'Enter' &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          send(input);
                        }
                      }}
                    />
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label="Отправить вопрос"
                    >
                      <ArrowUp size={20} aria-hidden="true" />
                    </button>
                  </div>
                </form>
                <p>
                  Не указывайте личные данные в чате.{' '}
                  <span>Ответы не заменяют консультацию специалиста.</span>
                </p>
              </footer>
            </div>
          </Modal>
        </>
      )}
    </ConsultantContext.Provider>
  );
}
