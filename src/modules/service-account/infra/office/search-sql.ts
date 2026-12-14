export const escapeSearch = (text: string) => text.replace(/[\\%_]/g, '\\$&');
