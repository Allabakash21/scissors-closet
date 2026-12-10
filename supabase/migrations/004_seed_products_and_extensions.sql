-- ============================================================================
-- scissors.closet — Extensions, Newsletter Table & Full Product Seed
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
