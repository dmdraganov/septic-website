'use client';

import productDetailsStyles from '../styles/product-details.module.css';

export function ProductDescription({
  description,
}: {
  description: string | null;
}) {
  if (!description?.trim()) return null;
  return (
    <section
      className={productDetailsStyles.productDescription}
      aria-labelledby="description-title"
    >
      <h2 id="description-title">О модели</h2>
      <div className={productDetailsStyles.productDescriptionContent}>
        {description
          .split(/\r?\n\s*\r?\n/)
          .map((paragraph) => paragraph.trim())
          .filter(Boolean)
          .map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
      </div>
    </section>
  );
}
