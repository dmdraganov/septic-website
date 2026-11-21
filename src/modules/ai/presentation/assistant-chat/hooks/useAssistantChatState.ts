'use client';

import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import type { RequestTopicCode } from '@/modules/requests/domain/request-topic';

import { useRequestDispatch } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { usePublicRequestOptions } from '@/modules/requests/presentation/ui/model/request-options-context';
import { requestActions } from '@/modules/requests/presentation/ui/lib/request-state';
import type { CatalogOption } from '@/modules/products/presentation/ui/model/catalog-context';
import { type AssistantHandoff } from '@/modules/requests/presentation/ui/model/request';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { DEFAULT_TOPIC } from '../data/start-choices';
import { messageText, PREPARING_REPLY } from '../lib/messages';
import { requestAssistantHandoff } from '../lib/handoff';
import { useChatScroll } from './chat-view';
import { chatFormSchema, chatInputSchema } from '../lib/validation';

const transport = new DefaultChatTransport({
  prepareSendMessagesRequest: ({ messages }) => ({
    body: {
      messages: messages.flatMap((message) => {
        if (message.role === 'system') return [];
        const text = messageText(message).trim();
        return text
          ? [{ role: message.role, parts: [{ type: 'text', text }] }]
          : [];
      }),
    },
  }),
});

export function useAssistantChatState(currentProduct?: CatalogOption) {
  const dispatch = useRequestDispatch();
  const { load } = usePublicRequestOptions();
  const [open, setOpen] = useState(false);
  const [isPreparingHandoff, setIsPreparingHandoff] = useState(false);
  const handoffRequest = useRef<symbol | null>(null);
  const messageForm = useForm({
    resolver: zodResolver(chatFormSchema),
    defaultValues: { input: '' },
    mode: 'onChange',
  });
  const [topic, setTopic] = useState<RequestTopicCode>(DEFAULT_TOPIC);
  const [model, setModel] = useState<CatalogOption | undefined>();
  const [announcement, setAnnouncement] = useState('');
  const chat = useChat({
    transport,
    onFinish: ({ message, isAbort, isError }) => {
      if (!isAbort && !isError) setAnnouncement(messageText(message));
    },
  });
  const { messages, status, error } = chat;
  const hasMessages = messages.length > 0;
  const isBusy = status === 'submitted' || status === 'streaming';
  const pendingHandoff = useRef<AssistantHandoff | null>(null);
  const { scroll, onHistoryScroll, followReply } = useChatScroll(
    open,
    messages,
    status
  );
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const request = pendingHandoff.current;
    if (open || !request) return;
    // Open the next native dialog after the chat has released its focus lock.
    const frame = requestAnimationFrame(() => {
      launcher.current?.focus({ preventScroll: true });
      dispatch(requestActions.assistantApplied(request));
      pendingHandoff.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [open, dispatch]);

  useEffect(
    () => () => {
      handoffRequest.current = null;
    },
    []
  );

  const clearHandoff = () => {
    handoffRequest.current = null;
    pendingHandoff.current = null;
    setIsPreparingHandoff(false);
    setAnnouncement('');
  };

  const submitMessage = (text: string) => {
    followReply();
    setAnnouncement(PREPARING_REPLY);
    void chat.sendMessage({ text });
  };

  const openAssistantChat = (
    product?: CatalogOption,
    trigger?: HTMLElement
  ) => {
    // Modal restores focus to the element focused before it opens.
    if (!open) (trigger ?? launcher.current)?.focus({ preventScroll: true });
    setOpen(true);
    void load();
    if (product && !isBusy && !handoffRequest.current) {
      setModel(product);
      setTopic(REQUEST_TOPICS.purchase);
      submitMessage(`Расскажите о модели ${product.name}`);
    }
  };

  const send = (value: string, nextTopic?: RequestTopicCode) => {
    const result = chatInputSchema.safeParse(value);
    if (!result.success || isBusy || handoffRequest.current) return;
    if (nextTopic) setTopic(nextTopic);
    submitMessage(result.data);
    messageForm.reset();
    if (window.matchMedia('(min-width: 768px)').matches) field.current?.focus();
    else if (document.activeElement !== field.current)
      scroll.current?.focus({ preventScroll: true });
  };

  const reset = async () => {
    clearHandoff();
    await chat.stop();
    followReply();
    chat.setMessages([]);
    chat.clearError();
    messageForm.reset();
    setModel(undefined);
    setTopic(DEFAULT_TOPIC);
    setAnnouncement('Новый диалог. Выберите тему или задайте вопрос.');
    requestAnimationFrame(() =>
      panel.current?.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    );
  };

  const handoff = async () => {
    if (isBusy || !hasMessages || handoffRequest.current) return;
    const request = Symbol();
    handoffRequest.current = request;
    setIsPreparingHandoff(true);
    setAnnouncement('Подготавливаем заявку…');
    try {
      const options = await load();
      if (handoffRequest.current !== request) return;
      const topicId =
        options?.topics.find(({ code }) => code === topic)?.id ?? 0;
      const result = await requestAssistantHandoff(messages, topicId);
      // A closed or reset chat must not reopen the form when the response arrives.
      if (handoffRequest.current !== request) return;
      pendingHandoff.current = result;
      setAnnouncement('Черновик заявки подготовлен.');
      setOpen(false);
    } finally {
      if (handoffRequest.current === request) {
        handoffRequest.current = null;
        setIsPreparingHandoff(false);
      }
    }
  };

  const retry = () => {
    if (isBusy || !hasMessages || handoffRequest.current) return;
    followReply();
    setAnnouncement(PREPARING_REPLY);
    void chat.regenerate();
  };

  const stopResponse = () => {
    void chat.stop();
    setAnnouncement('Ответ остановлен.');
  };

  return {
    currentProduct,
    open,
    messageForm,
    model,
    announcement,
    messages,
    hasMessages,
    status,
    error,
    isBusy,
    isPreparingHandoff,
    scroll,
    onHistoryScroll,
    panel,
    field,
    launcher,
    openAssistantChat,
    close: () => {
      clearHandoff();
      setOpen(false);
    },
    send,
    reset,
    handoff,
    retry,
    stopResponse,
  };
}

export type AssistantChatState = ReturnType<typeof useAssistantChatState>;
