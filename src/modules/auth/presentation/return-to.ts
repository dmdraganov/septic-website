const base = 'https://local.invalid';

export function getAuthReturnTo(value: string | string[] | undefined): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//')
  ) {
    return '/';
  }

  try {
    if (/[\s\\]/u.test(value) || /\p{Cc}/u.test(decodeURIComponent(value))) {
      return '/';
    }

    const url = new URL(value, base);
    const pathname = decodeURIComponent(url.pathname);
    if (
      url.origin !== base ||
      /%2f|%5c/i.test(url.pathname) ||
      pathname.includes('//') ||
      /^\/(login|register|forgot-password)\/?$/i.test(pathname)
    ) {
      return '/';
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}

export function authPageHref(
  page: '/login' | '/register' | '/forgot-password',
  returnTo: string,
  registered = false
) {
  const params = new URLSearchParams();
  if (returnTo !== '/') params.set('returnTo', returnTo);
  if (registered) params.set('registered', '1');
  return params.size ? `${page}?${params}` : page;
}
