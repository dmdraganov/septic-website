import { Fragment } from 'react';
import { OfficeRequestConsent } from '@/modules/service-account/presentation/office/requests/OfficeRequestConsent';
import { officeHref } from '@/modules/service-account/presentation/office/office-ui';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import { integer } from '@/modules/service-account/domain/office-search';
import {
  parseOfficeSearch,
  isOfficeReviewId,
  type SearchParams,
} from '@/modules/service-account/presentation/office/search-params';
import { OfficeDashboard } from '@/modules/service-account/presentation/office/OfficeDashboard';
import { OfficeRequestDetail } from '@/modules/service-account/presentation/office/requests/OfficeRequestDetail';
import {
  OfficeNewRequest,
  OfficeRequestList,
} from '@/modules/service-account/presentation/office/requests/OfficeRequests';
import { OfficeAudit } from '@/modules/service-account/presentation/office/audit/OfficeAudit';
import {
  OfficeClient,
  OfficeClients,
} from '@/modules/service-account/presentation/office/clients/OfficeClients';
import { OfficeEquipment } from '@/modules/service-account/presentation/office/equipment/OfficeEquipment';
import {
  OfficeEquipmentDetail,
  OfficeNewEquipment,
} from '@/modules/service-account/presentation/office/equipment/OfficeEquipmentDetail';
import {
  OfficeNotificationDeliveries,
  OfficeNotifications,
} from '@/modules/service-account/presentation/office/notifications/OfficeNotifications';
import {
  OfficeReviewDetail,
  OfficeReviews,
} from '@/modules/service-account/presentation/office/reviews/OfficeReviews';
import { OfficeCrews } from '@/modules/service-account/presentation/office/visits/OfficeCrews';
import { OfficeVisits } from '@/modules/service-account/presentation/office/visits/OfficeVisits';
import { OfficeCatalog } from '@/modules/service-account/presentation/office/catalog/OfficeCatalog';
import { OfficeLegalDocuments } from '@/modules/service-account/presentation/office/documents/OfficeLegalDocuments';
import { isLegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import { OfficeProductEditor } from '@/modules/service-account/presentation/office/catalog/OfficeProductEditor';

const adminSections = new Set(['catalog', 'documents', 'access', 'audit']);

export default async function OfficePage({
  params,
  searchParams,
}: {
  params: Promise<{ parts?: string[] }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ parts = [] }, rawSearch, user] = await Promise.all([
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
          (Object.keys(rawSearch).length
            ? '?' +
              new URLSearchParams(
                Object.entries(rawSearch).flatMap(([key, value]) =>
                  typeof value === 'string' ? [[key, value]] : []
                )
              ).toString()
            : '')
      )
    );
  const search = parseOfficeSearch(rawSearch);
  const [section, , , , extra] = parts;
  const admin = user.role.name === 'admin';
  if (
    (!admin && user.role.name !== 'manager') ||
    extra ||
    (!admin && adminSections.has(section))
  )
    notFound();
  return <OfficeContent parts={parts} search={search} user={user} />;
}

function OfficeContent({
  parts,
  search,
  user,
}: {
  parts: string[];
  search: ReturnType<typeof parseOfficeSearch>;
  user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;
}) {
  const admin = user.role.name === 'admin';
  const [section, item, third, fourth] = parts;
  const id = integer(item);
  let content;
  if (!section)
    content = (
      <>
        {!admin && search.roleChanged === '1' && (
          <p className="action-message" role="status">
            Ваша роль изменена на «Менеджер». Здесь доступны рабочие разделы
            панели.
          </p>
        )}
        <OfficeDashboard search={search} actorId={user.id} />
      </>
    );
  else if (section === 'requests' && id && third === 'consent' && !fourth) {
    content = <OfficeRequestConsent id={id} back={search.back} />;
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
  } else if ((section === 'clients' || section === 'access') && !third) {
    const access = section === 'access';
    if (
      id &&
      admin &&
      !access &&
      /^\/admin\/access(\?|$)/.test(search.back ?? '')
    ) {
      redirect(officeHref('/admin/access/' + id, { back: search.back }));
    }
    content = id ? (
      <OfficeClient
        id={id}
        search={search}
        admin={admin}
        actorId={user.id}
        access={access}
      />
    ) : !item ? (
      <OfficeClients search={search} access={access} />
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
        <OfficeProductEditor
          id={id}
          preview={third === 'preview'}
          backToCatalog={search.back}
          previewCard={search.catalogPreview === 'card'}
          result={search.catalogResult}
        />
      ) : !item ? (
        <OfficeCatalog search={search} />
      ) : null;
  } else if (
    section === 'documents' &&
    (!fourth || (integer(third) && fourth === 'preview'))
  ) {
    const kind = isLegalDocumentKind(item) ? item : undefined;
    if (item && !kind) notFound();
    content = (
      <OfficeLegalDocuments
        kind={kind}
        version={third}
        preview={fourth === 'preview'}
        search={search}
      />
    );
  } else if (section === 'reviews' && !third) {
    if (item && isOfficeReviewId(item)) {
      content = <OfficeReviewDetail id={item} search={search} admin={admin} />;
    } else if (!item) {
      if (search.review) {
        redirect(
          officeHref('/admin/reviews/' + search.review, { back: search.back })
        );
      }
      content = <OfficeReviews search={search} />;
    }
  } else if (section === 'visits' && item === 'crews' && !third && admin) {
    content = <OfficeCrews />;
  } else if (section === 'notifications' && !third) {
    if (item === 'deliveries') {
      content = <OfficeNotificationDeliveries search={search} />;
    } else if (!item) {
      if (search.delivery !== undefined || search.deliveryPage) {
        const delivery =
          search.delivery ?? (search.view === 'failed' ? 'failed' : undefined);
        redirect(
          officeHref('/admin/notifications/deliveries', {
            delivery,
            page: search.deliveryPage ?? search.page,
            sort: search.sort,
          })
        );
      }
      content = <OfficeNotifications search={search} />;
    }
  } else if (!item) {
    if (section === 'visits')
      content = <OfficeVisits search={search} admin={admin} />;
    if (section === 'audit') content = <OfficeAudit search={search} />;
  }
  if (!content) notFound();
  return <Fragment key={parts.join('/')}>{content}</Fragment>;
}
