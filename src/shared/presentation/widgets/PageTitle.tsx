import { Breadcrumbs } from '../components/navigation/Breadcrumbs';

export function PageTitle({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="page-title container">
      <Breadcrumbs title={title} />
      <h1>{title}</h1>
      {intro ? <p className="intro">{intro}</p> : null}
    </div>
  );
}
