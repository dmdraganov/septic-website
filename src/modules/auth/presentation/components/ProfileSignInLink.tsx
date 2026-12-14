import Link from 'next/link';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { authPageHref } from '../return-to';

export function ProfileSignInLink() {
  return (
    <Link
      className="text-button"
      href={authPageHref('/login', accountSections.profile.href)}
    >
      Войти снова
    </Link>
  );
}
