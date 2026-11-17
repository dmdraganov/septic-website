export type FormActionResult = {
  error?: string;
  reload?: boolean;
  fields?: Record<string, string>;
  message?: string;
  href?: string;
  copy?: string;
};

export type FormAction = (data: FormData) => Promise<FormActionResult>;
