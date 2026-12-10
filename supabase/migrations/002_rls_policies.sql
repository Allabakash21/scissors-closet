-- ============================================================================
-- scissors.closet — Row Level Security (RLS) & Storage Policies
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
