export type OfficeActionResult = {
  error?: string;
  reload?: boolean;
  fields?: Record<string, string>;
  message?: string;
  href?: string;
  copy?: string;
};

export type OfficeAction = (data: FormData) => Promise<OfficeActionResult>;
