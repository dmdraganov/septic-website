import type { Element, Root, RootContent } from 'hast';

const contentsLabel = 'В этом документе';

function element(
  tagName: string,
  children: Element['children'],
  properties: Element['properties'] = {}
): Element {
  return { type: 'element', tagName, properties, children };
}

function headingText(node: RootContent): string {
  if (node.type === 'text') return node.value;
  if (node.type !== 'element') return '';
  if (node.tagName === 'br') return ' ';
  if (node.tagName === 'img') return String(node.properties.alt ?? '');
  return node.children.map(headingText).join('');
}

export function rehypeDocumentContents() {
  return (tree: Root) => {
    const items: Element[] = [];
    const ids = new Set<string>();

    for (const heading of tree.children) {
      if (heading.type !== 'element' || !/^h[2-6]$/.test(heading.tagName))
        continue;

      const label = headingText(heading).replace(/\s+/gu, ' ').trim();
      if (!label) continue;

      const slug = label
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '');
      const base = `document-${slug || 'section'}`;
      let id = base;
      for (let suffix = 2; ids.has(id); suffix++) id = `${base}-${suffix}`;
      ids.add(id);

      heading.properties.id = id;
      heading.properties.tabIndex = -1;
      items.push(
        element('li', [
          element('a', [{ type: 'text', value: label }], {
            href: `#${id}`,
          }),
        ])
      );
    }

    if (items.length) {
      tree.children.unshift(
        element(
          'nav',
          [
            element('p', [{ type: 'text', value: contentsLabel }]),
            element('ul', items, { role: 'list' }),
          ],
          { ariaLabel: contentsLabel, dataDocumentContents: '' }
        )
      );
    }
  };
}
