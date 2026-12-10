-- ============================================================================
-- scissors.closet â€” Normalized PostgreSQL Schema (Supabase)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  email text NOT NULL,
  phone text,
  avatar_url text,
  tier text NOT NULL DEFAULT 'Atelier Member',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. USER ROLES (Server-verified RBAC: 'customer' | 'owner')
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'owner')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. CATEGORIES (Men's Clothing & Men's Accessories)
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  department text NOT NULL CHECK (department IN ('clothing', 'accessories')),
  description text,
  image_url text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  department text NOT NULL CHECK (department IN ('clothing', 'accessories')),
  sub_tag text,
  description text NOT NULL DEFAULT '',
  original_price integer NOT NULL CHECK (original_price >= 0),
  discounted_price integer NOT NULL CHECK (discounted_price >= 0),
  discount_percentage integer GENERATED ALWAYS AS (
    CASE
      WHEN original_price > 0 AND discounted_price < original_price
      THEN ROUND(((original_price - discounted_price)::numeric / original_price::numeric) * 100)::integer
      ELSE 0
    END
  ) STORED,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_featured boolean NOT NULL DEFAULT false,
  is_new_arrival boolean NOT NULL DEFAULT false,
  is_trending boolean NOT NULL DEFAULT false,
  is_bestseller boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  avg_rating numeric(3,2) NOT NULL DEFAULT 5.00,
  review_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. PRODUCT IMAGES
CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  storage_path text,
  alt_text text,
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. PRODUCT VARIANTS (Size + Color)
CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  size text NOT NULL DEFAULT 'Free Size',
  color text NOT NULL DEFAULT 'Obsidian Black',
  sku text NOT NULL UNIQUE,
  price_override integer CHECK (price_override IS NULL OR price_override >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, size, color)
);

-- 7. INVENTORY (Strict non-negative stock constraint)
CREATE TABLE IF NOT EXISTS public.inventory (
  variant_id uuid PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  reserved_quantity integer NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. CARTS & 9. CART ITEMS
CREATE TABLE IF NOT EXISTS public.carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  size text NOT NULL,
  color text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cart_id, product_id, size, color)
);

-- 10. WISHLISTS & 11. WISHLIST ITEMS
CREATE TABLE IF NOT EXISTS public.wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id uuid NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (wishlist_id, product_id)
);

-- 12. ADDRESSES
CREATE TABLE IF NOT EXISTS public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home',
  full_name text NOT NULL,
  phone text NOT NULL,
  line1 text NOT NULL,
  line2 text,
  city text NOT NULL,
  state text NOT NULL,
  pincode text NOT NULL,
  country text NOT NULL DEFAULT 'India',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. ORDERS & 14. ORDER ITEMS
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  shipping_address jsonb NOT NULL,
  subtotal integer NOT NULL CHECK (subtotal >= 0),
  discount_amount integer NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  shipping_charge integer NOT NULL DEFAULT 0 CHECK (shipping_charge >= 0),
  total_amount integer NOT NULL CHECK (total_amount >= 0),
  coupon_code text,
  status text NOT NULL DEFAULT 'Payment Pending' CHECK (
    status IN (
      'Payment Pending',
      'Payment Successful',
      'Order Confirmed',
      'Processing',
      'Packed',
      'Shipped',
      'Out for Delivery',
      'Delivered',
      'Cancelled',
      'Returned'
    )
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  size text NOT NULL,
  color text NOT NULL,
  unit_price integer NOT NULL CHECK (unit_price >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  image_url text
);

-- 15. PAYMENTS (Duplicate payment prevention via unique gateway/txn IDs)
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  gateway text NOT NULL DEFAULT 'razorpay',
  gateway_order_id text UNIQUE,
  transaction_id text UNIQUE,
  method text,
  amount integer NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'authorized', 'captured', 'failed', 'refunded')
  ),
  raw_payload jsonb,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 16. SHIPMENTS & 17. SHIPMENT EVENTS
CREATE TABLE IF NOT EXISTS public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'shiprocket',
  external_shipment_id text,
  courier_name text,
  awb_number text,
  tracking_url text,
  estimated_delivery date,
  current_status text NOT NULL DEFAULT 'Order Confirmed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  status text NOT NULL,
  location text,
  note text,
  event_time timestamptz NOT NULL DEFAULT now()
);

-- 18. REVIEWS
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name text NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title text NOT NULL,
  comment text NOT NULL,
  is_verified_purchase boolean NOT NULL DEFAULT false,
  is_approved boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, user_id)
);

-- 19. COUPONS & 20. COUPON REDEMPTIONS
CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value integer NOT NULL CHECK (discount_value > 0),
  min_order_amount integer NOT NULL DEFAULT 0,
  max_discount_amount integer,
  expires_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (coupon_id, order_id)
);

-- 21. BANNERS
CREATE TABLE IF NOT EXISTS public.banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot text NOT NULL DEFAULT 'hero',
  badge text,
  title text NOT NULL,
  subtitle text,
  cta_text text,
  cta_link text,
  image_url text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 22. CONTACT MESSAGES
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text NOT NULL,
  subject text,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_dept_pub ON public.products(department, is_published);
CREATE INDEX IF NOT EXISTS idx_variants_product ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON public.reviews(product_id, is_approved);

-- ============================================================================
-- SECURITY & BUSINESS LOGIC FUNCTIONS / TRIGGERS
-- ============================================================================

-- Server-side owner check (never trust client role claims)
CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'owner'
  );
$$;

-- Atomic inventory deduction to prevent race-condition overselling
CREATE OR REPLACE FUNCTION public.decrement_inventory_atomic(p_variant_id uuid, p_qty integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current integer;
BEGIN
  IF p_qty <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;

  SELECT quantity INTO v_current
  FROM public.inventory
  WHERE variant_id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND OR v_current < p_qty THEN
    RETURN false;
  END IF;

  UPDATE public.inventory
  SET quantity = quantity - p_qty,
      updated_at = now()
  WHERE variant_id = p_variant_id;

  RETURN true;
END;
$$;

-- Auto-create profile, customer role, cart, and wishlist on new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.carts (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO public.wishlists (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Recalculate product rating when reviews change
CREATE OR REPLACE FUNCTION public.recalculate_product_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prod_id uuid;
BEGIN
  v_prod_id := COALESCE(NEW.product_id, OLD.product_id);
  UPDATE public.products
  SET
    avg_rating = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 2)
      FROM public.reviews
      WHERE product_id = v_prod_id AND is_approved = true
    ), 5.00),
    review_count = (
      SELECT COUNT(*)::integer
      FROM public.reviews
      WHERE product_id = v_prod_id AND is_approved = true
    ),
    updated_at = now()
  WHERE id = v_prod_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_review_change ON public.reviews;
CREATE TRIGGER on_review_change
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.recalculate_product_rating();
-- ============================================================================
-- scissors.closet â€” Row Level Security (RLS) & Storage Policies
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES
CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_owner());
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- 2. USER ROLES (Only owner can view/manage roles; users can read their own role)
CREATE POLICY "Users view own role" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.is_owner());
CREATE POLICY "Owner manages roles" ON public.user_roles
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- 3. PUBLIC CATALOG TABLES (Public read, Owner-only write)
CREATE POLICY "Public read active categories" ON public.categories
  FOR SELECT USING (is_active = true OR public.is_owner());
CREATE POLICY "Owner manages categories" ON public.categories
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "Public read published products" ON public.products
  FOR SELECT USING (is_published = true OR public.is_owner());
CREATE POLICY "Owner manages products" ON public.products
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "Public read product images" ON public.product_images
  FOR SELECT USING (true);
CREATE POLICY "Owner manages product images" ON public.product_images
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "Public read product variants" ON public.product_variants
  FOR SELECT USING (is_active = true OR public.is_owner());
CREATE POLICY "Owner manages product variants" ON public.product_variants
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "Public read inventory" ON public.inventory
  FOR SELECT USING (true);
CREATE POLICY "Owner manages inventory" ON public.inventory
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "Public read active banners" ON public.banners
  FOR SELECT USING (is_active = true OR public.is_owner());
CREATE POLICY "Owner manages banners" ON public.banners
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- 4. CARTS & WISHLISTS (Strictly private to owner user)
CREATE POLICY "Users manage own cart" ON public.carts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own cart items" ON public.cart_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

CREATE POLICY "Users manage own wishlist" ON public.wishlists
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own wishlist items" ON public.wishlist_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid())
  );

-- 5. ADDRESSES
CREATE POLICY "Users manage own addresses" ON public.addresses
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 6. ORDERS, ORDER ITEMS, PAYMENTS, SHIPMENTS (Read own or Owner; Writes via Edge Functions or Owner)
CREATE POLICY "Users view own orders" ON public.orders
  FOR SELECT USING (auth.uid() = user_id OR public.is_owner());
CREATE POLICY "Owner updates orders" ON public.orders
  FOR UPDATE USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "Users view own order items" ON public.order_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_owner()))
  );

CREATE POLICY "Users view own payments" ON public.payments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_owner()))
  );

CREATE POLICY "Users view own shipments" ON public.shipments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_owner()))
  );
CREATE POLICY "Owner manages shipments" ON public.shipments
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "Users view own shipment events" ON public.shipment_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.shipments s
      JOIN public.orders o ON o.id = s.order_id
      WHERE s.id = shipment_id AND (o.user_id = auth.uid() OR public.is_owner())
    )
  );
CREATE POLICY "Owner manages shipment events" ON public.shipment_events
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- 7. REVIEWS (Verified-purchase check for inserts)
CREATE POLICY "Public read approved reviews" ON public.reviews
  FOR SELECT USING (is_approved = true OR auth.uid() = user_id OR public.is_owner());

CREATE POLICY "Verified buyers insert reviews" ON public.reviews
  FOR INSERT WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.order_items oi ON oi.order_id = o.id
      WHERE o.user_id = auth.uid()
        AND oi.product_id = reviews.product_id
        AND o.status IN ('Order Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered')
    )
  );

CREATE POLICY "Users edit or delete own reviews" ON public.reviews
  FOR UPDATE USING (auth.uid() = user_id OR public.is_owner());
CREATE POLICY "Users or owner delete reviews" ON public.reviews
  FOR DELETE USING (auth.uid() = user_id OR public.is_owner());

-- 8. COUPONS & REDEMPTIONS
CREATE POLICY "Public read active coupons" ON public.coupons
  FOR SELECT USING (is_active = true OR public.is_owner());
CREATE POLICY "Owner manages coupons" ON public.coupons
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "Users view own redemptions" ON public.coupon_redemptions
  FOR SELECT USING (auth.uid() = user_id OR public.is_owner());

-- 9. CONTACT MESSAGES
CREATE POLICY "Anyone can submit contact message" ON public.contact_messages
  FOR INSERT WITH CHECK (true);
CREATE POLICY "Owner manages contact messages" ON public.contact_messages
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- ============================================================================
-- SUPABASE STORAGE BUCKET FOR PRODUCT IMAGES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read product-images" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

CREATE POLICY "Owner upload product-images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'product-images' AND public.is_owner());

CREATE POLICY "Owner update product-images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-images' AND public.is_owner());

CREATE POLICY "Owner delete product-images" ON storage.objects
  FOR DELETE USING (bucket_id = 'product-images' AND public.is_owner());
-- ============================================================================
-- scissors.closet â€” Initial Seed Data (Categories, Products, Coupons, Banners)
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
  'AUTUMN / WINTER â€™26 ATELIER COLLECTION',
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
  ('SCISSORS15', 'percent', 15, 3000, '2027-12-31T23:59:59Z', true, '15% off on orders above â‚¹3,000'),
  ('VIP1000', 'fixed', 1000, 6000, '2027-12-31T23:59:59Z', true, 'Flat â‚¹1,000 off on orders above â‚¹6,000'),
  ('ATELIER20', 'percent', 20, 15000, '2027-12-31T23:59:59Z', true, '20% Privilege discount on orders above â‚¹15,000')
ON CONFLICT (code) DO NOTHING;
-- ============================================================================
-- scissors.closet â€” Extensions, Newsletter Table & Full Product Seed
-- ============================================================================

-- 1. NEWSLETTER SUBSCRIBERS TABLE
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can subscribe to newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Anyone can subscribe to newsletter" ON public.newsletter_subscribers
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Owner views newsletter subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Owner views newsletter subscribers" ON public.newsletter_subscribers
  FOR SELECT USING (public.is_owner());

-- 2. ADDITIONAL CAMPAIGN / SEASONAL BANNERS (Managed via Admin Dashboard)
INSERT INTO public.banners (slot, badge, title, subtitle, cta_text, cta_link, image_url, is_active, sort_order)
SELECT
  'seasonal',
  'WINTER & CEREMONIAL CAPSULE',
  'The Midnight Bandhgala & Overcoat Edit',
  'Structured virgin wool outerwear and mulberry silk occasion silhouettes tailored for evening distinction.',
  'Shop Seasonal Edit',
  '/shop?dept=clothing',
  'https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=1400&q=85',
  true,
  2
WHERE NOT EXISTS (SELECT 1 FROM public.banners WHERE slot = 'seasonal');

INSERT INTO public.banners (slot, badge, title, subtitle, cta_text, cta_link, image_url, is_active, sort_order)
SELECT
  'accessories_spotlight',
  'HOROLOGY & LEATHER ATELIER',
  'Details That Define Distinction',
  'From 24-jewel sapphire-crystal chronographs to vegetable-tanned Florentine leather weekenders, explore accessories engineered to age with character.',
  'Explore Accessories',
  '/shop?dept=accessories',
  'https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?auto=format&fit=crop&w=1000&q=85',
  true,
  3
WHERE NOT EXISTS (SELECT 1 FROM public.banners WHERE slot = 'accessories_spotlight');

-- 3. SEED 14 LUXURY PRODUCTS + IMAGES + VARIANTS + INVENTORY (Idempotent)
DO $$
DECLARE
  r record;
  v_prod_id uuid;
  v_cat_id uuid;
  v_var_id uuid;
  v_size text;
  v_color text;
  v_sku text;
BEGIN
  -- Helper inline block via temp table for clean idempotent seeding
  CREATE TEMP TABLE IF NOT EXISTS _seed_prods (
    slug text, name text, dept text, cat_slug text, sub_tag text,
    orig_price integer, sale_price integer, stock integer,
    sizes text[], colors text[], img1 text, img2 text, descr text,
    specs jsonb, is_feat boolean, is_new boolean, is_trend boolean, is_best boolean, rating numeric
  ) ON COMMIT DROP;

  TRUNCATE _seed_prods;

  INSERT INTO _seed_prods VALUES
  ('milanese-double-breasted-wool-overcoat','Milanese Double-Breasted Wool Overcoat','clothing','jackets','Formal wear',24999,18499,3,ARRAY['S','M','L','XL'],ARRAY['Obsidian Black','Espresso Brown'],'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85','Tailored from heavyweight Italian virgin wool-cashmere blend, this double-breasted overcoat features peak lapels, horn buttons, and a full satin cupro lining.','{"Fabric":"80% Virgin Wool, 20% Cashmere","Fit":"Tailored Silhouette","Care":"Dry Clean Only","Origin":"Crafted in Italy"}'::jsonb,true,true,true,true,4.9),
  ('aurelia-chronograph-automatic-watch','Aurelia Chronograph Automatic Watch','accessories','watches','Luxury Timepieces',32000,25600,2,ARRAY['Free Size'],ARRAY['Champagne Gold','Obsidian Black'],'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?auto=format&fit=crop&w=900&q=85','Powered by a 24-jewel automatic movement encased in 316L brushed PVD steel with anti-reflective sapphire crystal and hand-stitched calfskin strap.','{"Movement":"24-Jewel Automatic","WaterResistance":"10 ATM / 100m","CaseSize":"40mm Diameter","Crystal":"Sapphire Anti-Reflective"}'::jsonb,true,true,true,true,5.0),
  ('supima-silk-touch-mercerized-polo','Supima Silk-Touch Mercerized Polo','clothing','t-shirts','Casual wear',4499,3299,5,ARRAY['S','M','L','XL','XXL'],ARRAY['Obsidian Black','Alabaster Ivory','Midnight Navy'],'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=900&q=85','Double-mercerized extra-long staple Supima cotton knit offering a subtle liquid sheen, mother-of-pearl placket buttons, and a structured collar.','{"Fabric":"100% Mercerized Supima Cotton (220 GSM)","Fit":"Modern Slim Fit","Collar":"Ribbed Knit Spread","Wash":"Cold Gentle Cycle"}'::jsonb,true,false,true,true,4.8),
  ('sartorial-linen-cotton-pleated-trousers','Sartorial Linen-Cotton Pleated Trousers','clothing','trousers','Formal wear',6999,5499,4,ARRAY['S','M','L','XL'],ARRAY['Alabaster Ivory','Slate Grey','Obsidian Black'],'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85','Single reverse-pleat tailored trousers crafted from breathable European flax linen and organic cotton with side-adjuster waist tabs.','{"Fabric":"55% European Linen, 45% Cotton","Fit":"Tapered Tailored","Closure":"Extended Tab & Zip Fly","Pockets":"2 Slant, 2 Jetted Back"}'::jsonb,false,true,false,false,4.7),
  ('palazzo-hand-burnished-leather-weekender','Palazzo Hand-Burnished Leather Weekender','accessories','bags','Travel',18999,14250,2,ARRAY['Free Size'],ARRAY['Cognac Tan','Espresso Brown'],'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=85','Vegetable-tanned full-grain buffalo leather duffle bag with solid brushed brass hardware and dedicated 16-inch padded laptop sleeve.','{"Material":"Full-Grain Vegetable Tanned Leather","Dimensions":"52cm x 26cm x 28cm","Hardware":"Solid Brushed Brass","Lining":"Suede Cotton Twill"}'::jsonb,true,false,true,true,4.9),
  ('nocturne-silk-blend-bandhgala-sherwani-set','Nocturne Silk-Blend Bandhgala Sherwani Set','clothing','ethnic-wear','Occasion',21999,16999,3,ARRAY['M','L','XL'],ARRAY['Obsidian Black','Burgundy Wine'],'https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85','Architectural mandarin-collar Bandhgala jacket woven in raw Mulberry silk with tonal zardozi micro-embroidery on the cuffs.','{"Fabric":"75% Mulberry Silk, 25% Viscose","Embroidery":"Hand-finished Tonal Zardozi","SetIncludes":"Jacket & Trousers","Care":"Specialist Dry Clean"}'::jsonb,true,true,false,false,4.9),
  ('riviera-tortoiseshell-polarized-aviators','Riviera Tortoiseshell Polarized Aviators','accessories','sunglasses','Eyewear',8999,6499,6,ARRAY['Free Size'],ARRAY['Espresso Brown','Champagne Gold'],'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&q=85','Hand-cured Mazzucchelli cellulose acetate frames joined with titanium double-bridge detailing and polarized UV400 mineral lenses.','{"Frame":"Italian Mazzucchelli Acetate & Titanium","Lens":"Polarized UV400 Protection","Bridge":"18mm","Temple":"145mm"}'::jsonb,false,false,true,false,4.6),
  ('heavyweight-460gsm-french-terry-atelier-hoodie','Heavyweight 460GSM French Terry Atelier Hoodie','clothing','hoodies','Casual wear',6499,4999,5,ARRAY['S','M','L','XL','XXL'],ARRAY['Obsidian Black','Olive Drab','Alabaster Ivory'],'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=900&q=85','Boxy, dropped-shoulder silhouette engineered from 460 GSM diagonal loop-back organic cotton with a double-lined hood.','{"Fabric":"100% Organic Loopback Cotton (460 GSM)","Fit":"Relaxed Boxy Drop-Shoulder","Details":"Double-lined Hood","Shrinkage":"Pre-shrunk Enzyme Washed"}'::jsonb,false,true,true,true,4.8),
  ('kuroki-14oz-japanese-selvedge-denim-jeans','Kuroki 14oz Japanese Selvedge Denim Jeans','clothing','jeans','Casual wear',9499,7499,4,ARRAY['S','M','L','XL'],ARRAY['Midnight Navy','Obsidian Black'],'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=85','Woven on vintage shuttle looms in Okayama, Japan. Raw indigo rope-dyed selvedge denim featuring custom copper rivets.','{"Fabric":"14oz Kuroki Japanese Red-Line Selvedge","Fit":"Slim Tapered","Hardware":"Custom Engraved Copper Rivets","Wash":"Rinse Washed Raw"}'::jsonb,false,false,false,true,4.9),
  ('florentine-reversible-calfskin-dress-belt','Florentine Reversible Calfskin Dress Belt','accessories','belts','Leather Goods',4999,3799,1,ARRAY['M','L','XL'],ARRAY['Obsidian Black','Espresso Brown'],'https://images.unsplash.com/photo-1624222247344-550fb60583dc?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85','Versatile 35mm dress belt crafted from smooth black box calfskin on one side and grained espresso leather on the reverse.','{"Material":"100% Italian Full-Grain Calfskin","Width":"35mm","Buckle":"Rotating Brushed Champagne Alloy","Packaging":"Includes Dust Bag & Gift Box"}'::jsonb,false,false,false,true,4.7),
  ('2-ply-giza-cotton-poplin-formal-shirt','2-Ply Giza Cotton Poplin Formal Shirt','clothing','shirts','Formal wear',5499,4199,5,ARRAY['S','M','L','XL','XXL'],ARRAY['Alabaster Ivory','Midnight Navy','Obsidian Black'],'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85','120s two-ply Egyptian Giza cotton poplin shirt with removable brass collar stays and Australian mother-of-pearl buttons.','{"Fabric":"100% 2-Ply Egyptian Giza Cotton","Collar":"Cutaway Spread with Brass Stays","Cuffs":"Convertible Mitered Barrel","Fit":"Tailored Fit"}'::jsonb,false,true,false,false,4.8),
  ('rfid-saffiano-leather-bifold-cardholder','RFID Saffiano Leather Bifold & Cardholder','accessories','wallets','Leather Goods',3999,2899,0,ARRAY['Free Size'],ARRAY['Obsidian Black','Cognac Tan'],'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85','Scratch-resistant cross-grain Saffiano calfskin bifold wallet engineered with RFID shielding lining and 8 card slots.','{"Material":"Cross-Grain Saffiano Calfskin","Protection":"Integrated RFID Blocking","Capacity":"8 Cards + 2 Bill Compartments","Dimensions":"11cm x 8.5cm"}'::jsonb,false,false,false,false,4.8),
  ('tailored-resort-gurkha-linen-shorts','Tailored Resort Gurkha Linen Shorts','clothing','shorts','Casual wear',4299,3499,4,ARRAY['S','M','L','XL'],ARRAY['Alabaster Ivory','Olive Drab','Midnight Navy'],'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=85','High-waisted Riviera resort shorts featuring signature double-buckle Gurkha waistband closures and a 7-inch inseam.','{"Fabric":"100% Belgian Flax Linen","Inseam":"7 Inches","Waistband":"Signature Double-Buckle Gurkha","Care":"Machine Wash Cold"}'::jsonb,false,true,true,false,4.7),
  ('sterling-onyx-braided-cuff-bracelet','Sterling & Onyx Braided Cuff Bracelet','accessories','bracelets','Jewelry',5999,4499,4,ARRAY['Free Size'],ARRAY['Brushed Silver','Champagne Gold'],'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=900&q=85','https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=900&q=85','Hand-woven Nappa leather cord paired with a solid 925 sterling silver magnetic box clasp inlaid with matte black onyx.','{"Metal":"925 Sterling Silver & Matte Onyx","Strap":"Braided Italian Nappa Leather","Clasp":"Concealed Neodymium Lock","WristFit":"18.5cm - 20cm"}'::jsonb,false,true,false,false,4.9);

  FOR r IN SELECT * FROM _seed_prods LOOP
    SELECT id INTO v_cat_id FROM public.categories WHERE slug = r.cat_slug LIMIT 1;

    INSERT INTO public.products (
      category_id, name, slug, department, sub_tag, description,
      original_price, discounted_price, specs, is_featured,
      is_new_arrival, is_trending, is_bestseller, is_published, avg_rating
    ) VALUES (
      v_cat_id, r.name, r.slug, r.dept, r.sub_tag, r.descr,
      r.orig_price, r.sale_price, r.specs, r.is_feat,
      r.is_new, r.is_trend, r.is_best, true, r.rating
    )
    ON CONFLICT (slug) DO NOTHING
    RETURNING id INTO v_prod_id;

    IF v_prod_id IS NOT NULL THEN
      INSERT INTO public.product_images (product_id, image_url, alt_text, sort_order, is_primary)
      VALUES
        (v_prod_id, r.img1, r.name, 0, true),
        (v_prod_id, r.img2, r.name || ' detail', 1, false);

      FOREACH v_size IN ARRAY r.sizes LOOP
        FOREACH v_color IN ARRAY r.colors LOOP
          v_sku := upper(left(replace(r.slug, '-', ''), 8)) || '-' || upper(replace(v_size, ' ', '')) || '-' || upper(left(replace(v_color, ' ', ''), 4));
          INSERT INTO public.product_variants (product_id, size, color, sku)
          VALUES (v_prod_id, v_size, v_color, v_sku)
          ON CONFLICT (product_id, size, color) DO NOTHING
          RETURNING id INTO v_var_id;

          IF v_var_id IS NOT NULL THEN
            INSERT INTO public.inventory (variant_id, quantity)
            VALUES (v_var_id, r.stock)
            ON CONFLICT (variant_id) DO NOTHING;
          END IF;
        END LOOP;
      END LOOP;
    END IF;
  END LOOP;
END $$;
