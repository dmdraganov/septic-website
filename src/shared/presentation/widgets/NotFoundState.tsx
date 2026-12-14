import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

export function NotFoundState({ catalogHref }: { catalogHref: string }) {
  return (
    <section className="utility-page container">
      <p className="section-label">
        <span>404</span>
        <span aria-hidden="true">/</span>Страница не найдена
      </p>
      <h1>
        Кажется, здесь
        <br />
        пока ничего нет
      </h1>
      <p className="intro">
        Возможно, адрес изменился. Вернитесь к моделям или свяжитесь с нами —
        поможем с выбором.
      </p>
      <div className="button-row">
        <Link className="button" href={catalogHref}>
          Смотреть модели
          <ArrowRight aria-hidden="true" />
        </Link>
        <Link className="button secondary" href="/contacts">
          Контакты
        </Link>
      </div>
    </section>
  );
}
