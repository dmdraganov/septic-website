'use client';

export function ProductDescription({
  description,
}: {
  description: string | null;
}) {
  if (!description?.trim()) return null;
  return (
    <section
      className="product-description"
      aria-labelledby="description-title"
    >
      <h2 id="description-title">О модели</h2>
      <div className="product-description-content">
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
