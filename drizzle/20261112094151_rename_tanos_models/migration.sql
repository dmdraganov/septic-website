-- Match the catalog editor's lock order when updating products and drafts.
SELECT id
FROM products
WHERE slug IN ('septima-3', 'septima-5', 'septima-8')
ORDER BY id
FOR UPDATE;
--> statement-breakpoint
UPDATE products
SET name = 'ТАНОС ' || split_part(slug, '-', 2),
    office_revision = office_revision + 1
WHERE slug IN ('septima-3', 'septima-5', 'septima-8')
  AND name = 'Септима ' || split_part(slug, '-', 2);
--> statement-breakpoint
WITH captions(path, old_alt, new_alt) AS (
  VALUES
    ('/images/septic-product.webp', 'Септик Септима-3', 'Септик ТАНОС 3'),
    ('/images/production-team.webp', 'Работа с Септима-3 в мастерской', 'Работа с моделью ТАНОС 3 в мастерской'),
    ('/images/installation-hero.webp', 'Пример монтажа Септима-3 на участке', 'Пример монтажа модели ТАНОС 3 на участке'),
    ('/images/septic-product-2.webp', 'Септик Септима-5', 'Септик ТАНОС 5'),
    ('/images/septic-product-3.webp', 'Септик Септима-8', 'Септик ТАНОС 8')
), renamed_images AS (
  UPDATE product_images AS image
  SET alt = captions.new_alt
  FROM captions
  WHERE image.path = captions.path AND image.alt = captions.old_alt
), updated_drafts AS (
  SELECT draft.product_id,
         CASE
           WHEN draft.data->>'name' = 'Септима ' || split_part(product.slug, '-', 2)
           THEN jsonb_set(draft.data, '{name}', to_jsonb('ТАНОС ' || split_part(product.slug, '-', 2)))
           ELSE draft.data
         END AS data,
         COALESCE((
           SELECT jsonb_agg(
             CASE
               WHEN captions.path IS NULL THEN image.value
               ELSE jsonb_set(image.value, '{alt}', to_jsonb(captions.new_alt))
             END
             ORDER BY image.position
           )
           FROM jsonb_array_elements(draft.images) WITH ORDINALITY AS image(value, position)
           LEFT JOIN captions
             ON captions.path = image.value->>'path' AND captions.old_alt = image.value->>'alt'
         ), '[]'::jsonb) AS images
  FROM product_drafts AS draft
  JOIN products AS product ON product.id = draft.product_id
  WHERE product.slug IN ('septima-3', 'septima-5', 'septima-8')
)
UPDATE product_drafts AS draft
SET data = updated_drafts.data,
    images = updated_drafts.images,
    version = draft.version + 1
FROM updated_drafts
WHERE draft.product_id = updated_drafts.product_id
  AND (draft.data IS DISTINCT FROM updated_drafts.data OR draft.images IS DISTINCT FROM updated_drafts.images);
