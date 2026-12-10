import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PaginationLink } from './PaginationLink';

const number = new Intl.NumberFormat('ru-RU');

export function Pagination({
  page,
  last,
  href,
  label,
  focusTarget,
}: {
  page: number;
  last: number;
  href: (page: number) => string;
  label: string;
  focusTarget?: string;
}) {
  const previous = <ChevronLeft size={20} aria-hidden />;
  const next = <ChevronRight size={20} aria-hidden />;
  return (
    <nav className="pagination" aria-label={label}>
      {page > 1 ? (
        <PaginationLink
          className="pagination-control"
          href={href(page - 1)}
          aria-label="Предыдущая страница"
          focusTarget={focusTarget}
        >
          {previous}
        </PaginationLink>
      ) : (
        <span className="pagination-control" aria-disabled="true" aria-hidden>
          {previous}
        </span>
      )}
      <div className="pagination-pages">
        {pageNumbers(page, last).map((item) =>
          typeof item === 'string' ? (
            <span className="pagination-gap" key={item} aria-hidden>
              …
            </span>
          ) : (
            <PaginationLink
              className="pagination-control"
              key={item}
              href={href(item)}
              aria-current={item === page ? 'page' : undefined}
              aria-label={
                item === page
                  ? `Страница ${number.format(item)} из ${number.format(last)}`
                  : `Страница ${number.format(item)}`
              }
              tabIndex={item === page ? -1 : undefined}
              focusTarget={focusTarget}
            >
              {number.format(item)}
            </PaginationLink>
          )
        )}
      </div>
      <span className="pagination-position" aria-current="page">
        <span className="sr-only">Страница </span>
        {number.format(page)} из {number.format(last)}
      </span>
      {page < last ? (
        <PaginationLink
          className="pagination-control"
          href={href(page + 1)}
          aria-label="Следующая страница"
          focusTarget={focusTarget}
        >
          {next}
        </PaginationLink>
      ) : (
        <span className="pagination-control" aria-disabled="true" aria-hidden>
          {next}
        </span>
      )}
    </nav>
  );
}

function pageNumbers(page: number, last: number) {
  if (last <= 5) return Array.from({ length: last }, (_, index) => index + 1);
  if (page <= 2) return [1, 2, 3, 'after', last];
  if (page >= last - 1) return [1, 'before', last - 2, last - 1, last];
  return [
    1,
    ...(page > 3 ? ['before'] : []),
    page - 1,
    page,
    page + 1,
    ...(page < last - 2 ? ['after'] : []),
    last,
  ];
}
