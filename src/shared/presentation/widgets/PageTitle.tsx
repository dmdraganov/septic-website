import { Breadcrumbs } from '../components/navigation/Breadcrumbs';

export function PageTitle({
  title,
  intro,
  parent,
}: {
  title: string;
  intro?: string;
  parent?: { href: string; label: string };
}) {
  return (
    <div className="page-title container">
      <Breadcrumbs title={title} ancestors={parent ? [parent] : []} />
      <h1>{title}</h1>
      {intro ? <p className="intro">{intro}</p> : null}
    </div>
  );
}
