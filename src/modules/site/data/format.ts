type SpecValue = string | number | null | undefined;

const numberFormatter = new Intl.NumberFormat('ru-RU');

export function formatSpec(value: SpecValue, unit?: string): string | null {
  if (value == null || (typeof value === 'number' && !Number.isFinite(value)))
    return null;
  const text =
    typeof value === 'number' ? numberFormatter.format(value) : value.trim();
  if (!text) return null;
  return unit ? `${text}\u00a0${unit}` : text;
}

export function formatPrice(value: number | null | undefined): string {
  return formatSpec(value, '₽') ?? 'Цена уточняется';
}
