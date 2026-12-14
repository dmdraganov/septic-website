import { type ChatStatus, type UIMessage } from 'ai';
import {
  useEffect,
  useRef,
  useState,
  type RefObject,
  type UIEvent,
} from 'react';

const BOTTOM_THRESHOLD = 16;

export function useChatScroll(
  open: boolean,
  messages: UIMessage[],
  status: ChatStatus
) {
  const [history, setHistory] = useState<HTMLDivElement | null>(null);
  const followsReply = useRef(true);
  const hasMessages = messages.length > 0;

  useEffect(() => {
    if (!open) {
      followsReply.current = true;
      return;
    }
    if (history && followsReply.current)
      history.scrollTo({ top: messages.length ? history.scrollHeight : 0 });
  }, [open, history, messages, status]);

  useEffect(() => {
    if (!open || !hasMessages || !history) return;

    const observer = new ResizeObserver(() => {
      if (followsReply.current) history.scrollTo({ top: history.scrollHeight });
    });
    observer.observe(history);
    if (history.firstElementChild) observer.observe(history.firstElementChild);
    return () => observer.disconnect();
  }, [open, hasMessages, history]);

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

  return { history, historyRef: setHistory, onHistoryScroll, followReply };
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
