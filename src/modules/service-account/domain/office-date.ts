export function isoDay(text: string | undefined) {
  return text &&
    text >= '1900-01-01' &&
    text <= '9998-12-31' &&
    /^\d{4}-\d{2}-\d{2}$/.test(text) &&
    !Number.isNaN(Date.parse(text)) &&
    new Date(text).toISOString().slice(0, 10) === text
    ? text
    : undefined;
}

export function parseOfficeDate(text: string | undefined) {
  const date = text?.trim();
  if (!date) return undefined;
  if (/^\d{2}\.\d{2}\.\d{4}$/.test(date))
    return isoDay(date.split('.').reverse().join('-'));
  return isoDay(date);
}
