import { getRequestConsentDocument } from '@/modules/legal-documents/application/consent/get-for-request';
import { LegalDocumentContent } from '@/modules/legal-documents/presentation/widgets/LegalDocumentContent';
import { Heading } from '@/modules/service-account/presentation/office/office-ui';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth/presentation/session';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import {
  integer,
  type Search,
} from '@/modules/service-account/infra/office-queries';
import { OfficeDashboard } from '@/modules/service-account/presentation/office/OfficeDashboard';
import { OfficeNav } from '@/modules/service-account/presentation/office/OfficeNav';
import {
  OfficeRequestDetail,
  OfficeNewRequest,
  OfficeRequestList,
} from '@/modules/service-account/presentation/office/OfficeRequests';
import {
  OfficeAudit,
  OfficeClient,
  OfficeClients,
  OfficeEquipment,
  OfficeEquipmentDetail,
  OfficeNewEquipment,
  OfficeNotifications,
  OfficeReviews,
  OfficeVisits,
} from '@/modules/service-account/presentation/office/OfficeOperations';
import {
  OfficeCatalog,
  OfficeDocuments,
  OfficeProduct,
} from '@/modules/service-account/presentation/office/OfficeContent';

const adminSections = new Set(['catalog', 'documents', 'access', 'audit']);

export default async function OfficePage({
  params,
  searchParams,
}: {
  params: Promise<{ parts?: string[] }>;
  searchParams: Promise<Search>;
}) {
  const [{ parts = [] }, search, user] = await Promise.all([
    params,
    searchParams,
    getSessionUser(),
  ]);
  if (!user)
    redirect(
      authPageHref(
        '/login',
        '/admin' +
          parts.map((part) => '/' + encodeURIComponent(part)).join('') +
          (Object.keys(search).length
            ? '?' +
              new URLSearchParams(
                Object.entries(search).flatMap(([key, value]) =>
                  typeof value === 'string' ? [[key, value]] : []
                )
              ).toString()
            : '')
      )
    );
  const admin = user.role.name === 'admin';
  if (!admin && user.role.name !== 'manager') notFound();
  const [section, item, third, fourth, extra] = parts;
  if (extra || (!admin && adminSections.has(section))) notFound();
  const id = integer(item);
  let content;
  if (!section) content = <OfficeDashboard search={search} actorId={user.id} />;
  else if (section === 'requests' && id && third === 'consent' && !fourth) {
    const document = await getRequestConsentDocument(id);
    if (!document) notFound();
    content = (
      <>
        <Heading
          title={'Согласие · редакция №' + document.id}
          back={{ href: '/admin/requests/' + id, label: 'К заявке' }}
        />
        <article className="document-page office-document-preview">
          <LegalDocumentContent
            markdown={document.text}
            relatedHref="/privacy"
            relatedTitle="Политика конфиденциальности"
          />
        </article>
      </>
    );
  } else if (section === 'requests' && !third) {
    content =
      item === 'new' ? (
        <OfficeNewRequest />
      ) : id ? (
        <OfficeRequestDetail
          id={id}
          actorId={user.id}
          admin={admin}
          search={search}
        />
      ) : !item ? (
        <OfficeRequestList search={search} actorId={user.id} />
      ) : null;
  } else if (section === 'clients' && !third) {
    content = id ? (
      <OfficeClient id={id} search={search} admin={admin} />
    ) : !item ? (
      <OfficeClients search={search} />
    ) : null;
  } else if (section === 'equipment' && !third) {
    content =
      item === 'new' ? (
        <OfficeNewEquipment />
      ) : id ? (
        <OfficeEquipmentDetail id={id} search={search} />
      ) : !item ? (
        <OfficeEquipment search={search} />
      ) : null;
  } else if (
    section === 'catalog' &&
    !fourth &&
    (!third || (id && third === 'preview'))
  ) {
    content =
      id || item === 'new' ? (
        <OfficeProduct id={id} preview={third === 'preview'} />
      ) : !item ? (
        <OfficeCatalog />
      ) : null;
  } else if (
    section === 'documents' &&
    (!item || item === 'consent' || item === 'privacy') &&
    (!fourth || (integer(third) && fourth === 'preview'))
  ) {
    content = (
      <OfficeDocuments
        kind={item as 'consent' | 'privacy' | undefined}
        version={third}
        preview={fourth === 'preview'}
        search={search}
      />
    );
  } else if (!item) {
    if (section === 'visits')
      content = <OfficeVisits search={search} admin={admin} />;
    if (section === 'reviews')
      content = <OfficeReviews search={search} admin={admin} />;
    if (section === 'notifications')
      content = <OfficeNotifications search={search} />;
    if (section === 'access')
      content = <OfficeClients search={search} access />;
    if (section === 'audit') content = <OfficeAudit search={search} />;
  }
  if (!content) notFound();
  return (
    <OfficeNav name={user.name ?? user.email} admin={admin}>
      {content}
    </OfficeNav>
  );
}
