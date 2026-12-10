-- ============================================================================
-- scissors.closet — Initial Seed Data (Categories, Products, Coupons, Banners)
-- ============================================================================

-- 1. CATEGORIES (10 Men's Clothing + 7 Men's Accessories)
INSERT INTO public.categories (name, slug, department, sort_order) VALUES
  ('T-shirts', 't-shirts', 'clothing', 1),
  ('Shirts', 'shirts', 'clothing', 2),
  ('Jeans', 'jeans', 'clothing', 3),
  ('Trousers', 'trousers', 'clothing', 4),
  ('Casual wear', 'casual-wear', 'clothing', 5),
  ('Formal wear', 'formal-wear', 'clothing', 6),
  ('Hoodies', 'hoodies', 'clothing', 7),
  ('Jackets', 'jackets', 'clothing', 8),
  ('Ethnic wear', 'ethnic-wear', 'clothing', 9),
  ('Shorts', 'shorts', 'clothing', 10),
  ('Watches', 'watches', 'accessories', 11),
  ('Wallets', 'wallets', 'accessories', 12),
  ('Belts', 'belts', 'accessories', 13),
  ('Sunglasses', 'sunglasses', 'accessories', 14),
  ('Caps', 'caps', 'accessories', 15),
  ('Bags', 'bags', 'accessories', 16),
  ('Bracelets', 'bracelets', 'accessories', 17),
  ('Other fashion accessories', 'other-accessories', 'accessories', 18)
ON CONFLICT (slug) DO NOTHING;

-- 2. HERO BANNER
INSERT INTO public.banners (slot, badge, title, subtitle, cta_text, cta_link, image_url, is_active, sort_order)
VALUES (
  'hero',
  'AUTUMN / WINTER ’26 ATELIER COLLECTION',
  'Architectural Tailoring for the Modern Gentleman',
  'Crafted from Italian virgin wools, Japanese selvedge denim, and hand-burnished leathers. Designed with uncompromising precision.',
  'Explore The Collection',
  '/shop',
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1800&q=85',
  true,
  1
)
ON CONFLICT DO NOTHING;

-- 3. ACTIVE PRIVILEGE COUPONS
INSERT INTO public.coupons (code, discount_type, discount_value, min_order_amount, expires_at, is_active, description) VALUES
  ('SCISSORS15', 'percent', 15, 3000, '2027-12-31T23:59:59Z', true, '15% off on orders above ₹3,000'),
  ('VIP1000', 'fixed', 1000, 6000, '2027-12-31T23:59:59Z', true, 'Flat ₹1,000 off on orders above ₹6,000'),
  ('ATELIER20', 'percent', 20, 15000, '2027-12-31T23:59:59Z', true, '20% Privilege discount on orders above ₹15,000')
ON CONFLICT (code) DO NOTHING;
