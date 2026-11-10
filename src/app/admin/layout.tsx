import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/modules/service-account/presentation/office/office.css';

export const metadata: Metadata = {
  title: 'Рабочая панель',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
