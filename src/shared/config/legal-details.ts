import z from 'zod';

const companyDetails = {
  name: '',
  address: 'г. Москва, ул. Ленина, д. 8',
  inn: '',
  ogrn: '',
  email: 'abcd@gmail.com',
};

const legalOperatorSchema = z.object({
  name: z.string().trim().min(1),
  address: z.string().trim().min(1),
  inn: z
    .string()
    .trim()
    .regex(/^(?:\d{10}|\d{12})$/),
  ogrn: z
    .string()
    .trim()
    .regex(/^(?:\d{13}|\d{15})$/),
  email: z.string().trim().pipe(z.email()),
});

const operator = legalOperatorSchema.safeParse(companyDetails);

export const legalDetails = {
  company: companyDetails,
  operator: operator.success ? operator.data : undefined,
};
