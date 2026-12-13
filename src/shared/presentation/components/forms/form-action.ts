export type FormActionResult = {
  error?: string;
  reload?: boolean;
  fields?: Record<string, string>;
  message?: string;
  href?: string;
  replace?: boolean;
  copy?: string;
};

export type FormAction = (data: FormData) => Promise<FormActionResult>;
