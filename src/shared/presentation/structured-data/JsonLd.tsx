import type { Graph } from 'schema-dts';

export function JsonLd({ nodes }: { nodes: Graph['@graph'] }) {
  const graph: Graph = { '@context': 'https://schema.org', '@graph': nodes };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(graph).replace(/</g, '\\u003c'),
      }}
    />
  );
}
