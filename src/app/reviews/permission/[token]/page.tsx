import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ReviewPermission } from '@/modules/reviews/presentation/widgets/ReviewPermission';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import '@/modules/service-account/presentation/office/office.css';

export const metadata: Metadata = {
  title: 'Публикация отзыва',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function PermissionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) notFound();
  return (
    <>
      <PageTitle title="Публикация отзыва" />
      <section className="container">
        <ReviewPermission owner={{ token }} />
      </section>
    </>
  );
}
