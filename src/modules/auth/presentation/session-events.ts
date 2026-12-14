export const siteSessionChanged = 'site-session-changed';

export function refreshSiteSession() {
  window.dispatchEvent(new Event(siteSessionChanged));
}
