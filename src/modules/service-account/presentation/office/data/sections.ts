import {
  ClipboardList,
  FileText,
  History,
  House,
  MessageSquare,
  Package,
  ShieldCheck,
  Users,
} from 'lucide-react';

export const operations = [
  { href: '/admin', label: 'Сегодня', Icon: House },
  { href: '/admin/requests', label: 'Заявки', Icon: ClipboardList },
  { href: '/admin/clients', label: 'Клиенты', Icon: Users },
  { href: '/admin/reviews', label: 'Отзывы', Icon: MessageSquare },
];
export const management = [
  { href: '/admin/catalog', label: 'Каталог', Icon: Package },
  { href: '/admin/documents', label: 'Документы', Icon: FileText },
  { href: '/admin/access', label: 'Доступ', Icon: ShieldCheck },
  { href: '/admin/audit', label: 'Журнал', Icon: History },
];
