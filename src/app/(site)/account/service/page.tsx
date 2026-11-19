import type { Metadata } from 'next';
import { AccountService } from '@/modules/service-account/presentation/account/AccountService';
export const metadata: Metadata = { title: 'Вызвать специалиста' };
export default function RepeatRequestPage(
  props: Parameters<typeof AccountService>[0]
) {
  return <AccountService {...props} />;
}
