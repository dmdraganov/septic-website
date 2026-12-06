import { type ChatStatus, type UIMessage } from 'ai';
import { useEffect, useRef, type RefObject, type UIEvent } from 'react';

const BOTTOM_THRESHOLD = 16;

export function useChatScroll(
  open: boolean,
  messages: UIMessage[],
  status: ChatStatus
) {
  const scroll = useRef<HTMLDivElement>(null);
  const followsReply = useRef(true);
  const hasMessages = messages.length > 0;

  useEffect(() => {
    if (!open) {
      followsReply.current = true;
      return;
    }
    const history = scroll.current;
    if (history && followsReply.current)
      history.scrollTop = messages.length ? history.scrollHeight : 0;
  }, [open, messages, status]);

  useEffect(() => {
    const history = scroll.current;
    if (!open || !hasMessages || !history) return;

    const observer = new ResizeObserver(() => {
      if (followsReply.current) history.scrollTop = history.scrollHeight;
    });
    observer.observe(history);
    return () => observer.disconnect();
  }, [open, hasMessages]);

  const onHistoryScroll = ({ currentTarget }: UIEvent<HTMLDivElement>) => {
    const distanceFromBottom =
      currentTarget.scrollHeight -
      currentTarget.clientHeight -
      currentTarget.scrollTop;
    followsReply.current = distanceFromBottom <= BOTTOM_THRESHOLD;
  };

  const followReply = () => {
    followsReply.current = true;
  };

  return { scroll, onHistoryScroll, followReply };
}

export function useChatViewport(
  open: boolean,
  panel: RefObject<HTMLDivElement | null>
) {
  useEffect(() => {
    const dialog = panel.current?.closest('dialog');
    if (!open || !dialog) return;

    const viewport = window.visualViewport;
    const resize = () => {
      dialog.style.setProperty(
        '--chat-viewport',
        `${viewport?.height ?? window.innerHeight}px`
      );
      dialog.style.setProperty(
        '--chat-offset',
        `${viewport?.offsetTop ?? 0}px`
      );
    };
    resize();
    window.addEventListener('resize', resize);
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      window.removeEventListener('resize', resize);
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
    };
  }, [open, panel]);
}
