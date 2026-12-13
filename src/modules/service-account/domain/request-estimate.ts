export const estimateAmountPattern = /^\d{1,10}([.,]\d{1,2})?$|^$/;

const estimateFields = [
  { name: 'equipment', label: 'Оборудование' },
  { name: 'installation', label: 'Монтаж' },
  { name: 'extras', label: 'Допработы' },
] as const;

export type Estimate = Record<
  (typeof estimateFields)[number]['name'],
  string | null
>;

export function calculateEstimate(values: Estimate) {
  const missing: string[] = [];
  const invalid: string[] = [];
  let total = 0;
  const rows = estimateFields.map(({ name, label }) => {
    const raw = values[name]?.trim();
    let kopecks: number | null = null;
    if (!raw) missing.push(label);
    else if (!estimateAmountPattern.test(raw)) invalid.push(label);
    else {
      const [rubles, fraction = ''] = raw.split(/[.,]/);
      kopecks = Number(rubles) * 100 + Number(fraction.padEnd(2, '0'));
      total += kopecks;
    }
    return { name, label, kopecks };
  });
  return {
    rows,
    missing,
    invalid,
    total: invalid.length || missing.length === rows.length ? null : total,
  };
}
