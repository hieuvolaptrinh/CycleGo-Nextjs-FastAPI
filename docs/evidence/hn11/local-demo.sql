-- Chỉ chạy sau app.seed_shop trên PostgreSQL tạm có tên hn11.
BEGIN;
DO $$
BEGIN
    IF current_database() <> 'hn11' OR EXISTS (SELECT 1 FROM products WHERE slug = 'hn11-trail-x2') THEN
        RAISE EXCEPTION 'Expected a fresh hn11 demo database';
    END IF;
END $$;

INSERT INTO product_images (product_id, url)
SELECT id, '/images/cyclego/trail.webp' FROM products WHERE slug = 'demo-trail-x1';

INSERT INTO products (name, slug, category_id, brand_id, product_type)
SELECT 'Trail X2', 'hn11-trail-x2', category_id, brand_id, 'bicycle'
FROM products WHERE slug = 'demo-trail-x1';

INSERT INTO product_variants (product_id, sku, size, color, unit_price_minor)
SELECT id, 'HN11-X2-L-BLK', 'L', 'Đen', 4800000 FROM products WHERE slug = 'hn11-trail-x2';

INSERT INTO inventory (variant_id, on_hand)
SELECT id, 2 FROM product_variants WHERE sku = 'HN11-X2-L-BLK';
COMMIT;
