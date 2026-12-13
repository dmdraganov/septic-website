import Image from 'next/image';
import Link from 'next/link';
import { profileAvatarPath } from '@/shared/domain/media/image';
import { accountSections } from '@/shared/presentation/data/account-sections';
import styles from './account-profile-link.module.css';

export type AccountProfileIdentity = {
  name: string;
  surname: string | null;
  avatarPath: string | null;
};

export function AccountProfileLink({
  profile: { name, surname, avatarPath },
  className,
  current,
}: {
  profile: AccountProfileIdentity;
  className: string;
  current?: 'page' | 'location';
}) {
  const firstName = name.trim();
  const surnameInitial = surname?.trim()[0]?.toLocaleUpperCase('ru');
  const shortName = surnameInitial
    ? `${firstName}\u00a0${surnameInitial}.`
    : firstName;
  const initials = [surnameInitial, firstName[0]]
    .join('')
    .toLocaleUpperCase('ru');
  const photo = profileAvatarPath(avatarPath);

  return (
    <Link
      href={accountSections.profile.href}
      className={className}
      aria-current={current}
    >
      <span className={styles.profile}>
        <span className={styles.avatar} aria-hidden="true">
          {photo ? (
            <Image src={photo} alt="" width={40} height={40} unoptimized />
          ) : (
            initials
          )}
        </span>
        <span className={styles.details}>
          <span>{accountSections.profile.label}</span>
          <span className={`caption ${styles.name}`}>{shortName}</span>
        </span>
      </span>
    </Link>
  );
}
