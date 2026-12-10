import type { BreadcrumbList } from 'schema-dts';
import { homeBreadcrumb } from '../data/navigation';

export function breadcrumbList(
  url: URL,
  title: string,
  parent?: { href: string; label: string }
): BreadcrumbList {
  const crumbs = [
    { name: homeBreadcrumb.label, url: new URL(homeBreadcrumb.href, url).href },
    ...(parent
      ? [{ name: parent.label, url: new URL(parent.href, url).href }]
      : []),
    { name: title, url: url.href },
  ];

  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      // Google uses item, and Yandex documents url for the same target.
      item: crumb.url,
      url: crumb.url,
    })),
  };
}
