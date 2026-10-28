export interface DbQueryOptions<
  Filters extends object,
  SortField extends string,
> {
  filters?: Filters;
  sort?: {
    field: SortField;
    direction: 'asc' | 'desc';
  };
  pagination: {
    limit: number;
    offset: number;
  };
}
