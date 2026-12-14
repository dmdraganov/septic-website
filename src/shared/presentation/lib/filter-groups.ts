type Query = Record<string, string | undefined>;

type FilterGroup<T extends Query> = {
  name: keyof T;
  related?: readonly (keyof T)[];
};

export function activeFilterGroups<
  T extends Query,
  Group extends FilterGroup<T>,
>(search: T, filters: readonly Group[]) {
  return filters.filter(({ name, related }) =>
    Boolean(search[name] || related?.some((key) => search[key]))
  );
}

export function withoutFilterGroup<T extends Query>(
  search: T,
  { name, related = [] }: FilterGroup<T>
) {
  const remaining = { ...search, page: undefined };
  delete remaining[name];
  for (const key of related) delete remaining[key];
  return remaining;
}
