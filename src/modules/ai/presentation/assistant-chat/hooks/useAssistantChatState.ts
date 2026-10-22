'use client';

import { type Product } from '@/modules/products/presentation/model/product';
import { useEnquiry } from '@/modules/requests/presentation/hooks/useEnquiry';
import { useChat } from '@ai-sdk/react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_TOPIC } from '../data/start-choices';
import {
  appendHandoffContext,
  messageText,
  PREPARING_REPLY,
} from '../lib/messages';
import { useChatScroll } from './chat-view';

export function useAssistantChatState() {
  const { draft, setDraft, openEnquiry } = useEnquiry();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [topic, setTopic] = useState(DEFAULT_TOPIC);
  const [model, setModel] = useState<Product | undefined>();
  const [announcement, setAnnouncement] = useState('');
  const chat = useChat({
    onFinish: ({ message, isAbort, isError }) => {
      if (!isAbort && !isError) setAnnouncement(messageText(message));
    },
  });
  const { messages, status, error } = chat;
  const hasMessages = messages.length > 0;
  const isBusy = status === 'submitted' || status === 'streaming';
  const pendingHandoff = useRef<{
    topic: string;
    model: string;
  } | null>(null);
  const { scroll, onHistoryScroll, followReply } = useChatScroll(
    open,
    messages,
    status
  );
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const enquiry = pendingHandoff.current;
    if (open || !enquiry) return;
    // Open the next native dialog after the chat has released its focus lock.
    const frame = requestAnimationFrame(() => {
      launcher.current?.focus({ preventScroll: true });
      openEnquiry(enquiry.topic, enquiry.model);
      pendingHandoff.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [open, openEnquiry]);

  const submitMessage = (text: string) => {
    followReply();
    setAnnouncement(PREPARING_REPLY);
    void chat.sendMessage({ text });
  };

  const openAssistantChat = (product?: Product, trigger?: HTMLElement) => {
    // Modal restores focus to the element focused before it opens.
    if (!open) (trigger ?? launcher.current)?.focus({ preventScroll: true });
    setOpen(true);
    if (product && !isBusy) {
      setModel(product);
      setTopic('Покупка септика');
      submitMessage(`Расскажите о модели ${product.name}`);
    }
  };

  const send = (value: string, nextTopic?: string) => {
    const text = value.trim();
    if (!text || isBusy) return;
    if (nextTopic) setTopic(nextTopic);
    submitMessage(text);
    setInput('');
    if (window.matchMedia('(min-width: 768px)').matches) field.current?.focus();
    else if (document.activeElement !== field.current)
      scroll.current?.focus({ preventScroll: true });
  };

  const reset = async () => {
    await chat.stop();
    followReply();
    chat.setMessages([]);
    chat.clearError();
    setInput('');
    setModel(undefined);
    setTopic(DEFAULT_TOPIC);
    setAnnouncement('Новый диалог. Выберите тему или задайте вопрос.');
    requestAnimationFrame(() =>
      panel.current?.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    );
  };

  const handoff = () => {
    const comment = appendHandoffContext(draft.comment, messages);
    if (comment !== draft.comment) setDraft({ ...draft, comment });
    pendingHandoff.current = { topic, model: model?.name ?? draft.model };
    setOpen(false);
  };

  const retry = () => {
    if (isBusy || !hasMessages) return;
    followReply();
    setAnnouncement(PREPARING_REPLY);
    void chat.regenerate();
  };

  const stopResponse = () => {
    void chat.stop();
    setAnnouncement('Ответ остановлен.');
  };

  return {
    open,
    input,
    model,
    announcement,
    messages,
    hasMessages,
    status,
    error,
    isBusy,
    scroll,
    onHistoryScroll,
    panel,
    field,
    launcher,
    openAssistantChat,
    close: () => setOpen(false),
    setInput,
    send,
    reset,
    handoff,
    retry,
    stopResponse,
  };
}

export type AssistantChatState = ReturnType<typeof useAssistantChatState>;
