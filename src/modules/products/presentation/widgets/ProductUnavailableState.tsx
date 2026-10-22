import { RequestButton } from '@/modules/requests/presentation/components/RequestButton';

export function ProductUnavailableState() {
  return (
    <section className="utility-page container">
      <h1>Модель сейчас недоступна в каталоге</h1>
      <p className="intro">
        Поможем подобрать подходящее оборудование для вашего участка.
      </p>
      <RequestButton arrow={false} />
    </section>
  );
}
