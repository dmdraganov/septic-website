export type Search = Record<string, string | undefined>;

export const officePageSizes = ['15', '30', '50'] as const;
export const defaultOfficePageSize = 30;

export function officeHref(path: string, search: Search) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(search))
    if (typeof value === 'string' && value) query.set(key, value);
  return query.size ? path + '?' + query : path;
}

export const integer = (text: string | undefined) =>
  text && /^\d{1,10}$/.test(text) && Number(text) <= 2147483647
    ? Number(text)
    : undefined;

export function officeReturnHref(
  value: string | undefined,
  allowedPaths: readonly (string | RegExp)[]
) {
  if (!value?.startsWith('/admin') || /\s|\\/.test(value)) return undefined;
  const path = value.split(/[?#]/u, 1)[0];
  if (
    !allowedPaths.some((pattern) =>
      typeof pattern === 'string' ? path === pattern : pattern.test(path)
    )
  )
    return undefined;
  return value;
}
