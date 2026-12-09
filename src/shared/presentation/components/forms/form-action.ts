export type FormActionResult = {
  error?: string;
  errorLink?: { href: string; label: string };
  reload?: boolean;
  fields?: Record<string, string>;
  message?: string;
  href?: string;
  copy?: string;
};

export type FormAction = (data: FormData) => Promise<FormActionResult>;
