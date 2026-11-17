'use client';

import { ArrowUpRight } from 'lucide-react';

export function MessengerLinks({ compact = false }: { compact?: boolean }) {
  return (
    <>
      <div
        className={`messengers ${compact ? 'messengers-compact' : ''}`}
        aria-label="Мессенджеры"
      >
        <a
          href="https://wa.me/79299112969"
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp
          <ArrowUpRight size={20} aria-hidden="true" />
        </a>
        <a
          href="https://t.me/Birma_83"
          target="_blank"
          rel="noopener noreferrer"
        >
          Telegram
          <ArrowUpRight size={20} aria-hidden="true" />
        </a>
        <a
          href="https://max.ru/u/f9LHodD0cOKIawYQkLX239U_o2K9CIGxfkV404W8wAuLFDIPW2vMCPvid_I"
          target="_blank"
          rel="noopener noreferrer"
        >
          MAX
          <ArrowUpRight size={20} aria-hidden="true" />
        </a>
      </div>
    </>
  );
}
