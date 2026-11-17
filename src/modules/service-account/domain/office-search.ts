export type Search = Record<string, string | undefined>;

export const integer = (text: string | undefined) =>
  text && /^\d{1,10}$/.test(text) && Number(text) <= 2147483647
    ? Number(text)
    : undefined;
