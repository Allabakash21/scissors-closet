# scissors.closet — Men's Luxury Fashion & Accessories Platform

Full-stack production e-commerce platform built with **React + Vite + TypeScript + Tailwind CSS + Framer Motion**, powered by **Supabase** (PostgreSQL, Auth, Storage, Row Level Security, Edge Functions), **Razorpay** (Prepaid Online Payments only — no COD), **Shiprocket** (Courier & AWB Tracking), and deployable on **Cloudflare Pages**.

## 1. Local Development

```bash
npm install
cp .env.example .env
# Fill VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_RAZORPAY_KEY_ID in .env
npm run dev
```

## 2. Database Setup (Supabase SQL Migrations)

Run the SQL files in order inside your Supabase Dashboard → **SQL Editor**:

1. `supabase/migrations/001_schema.sql` — 22 normalized tables, indexes, atomic inventory decrement RPC, triggers.
2. `supabase/migrations/002_rls_policies.sql` — Row Level Security policies + `product-images` Storage bucket policies.
3. `supabase/migrations/003_seed_data.sql` — 18 clothing & accessories categories, hero banner, privilege coupons.
4. `supabase/migrations/004_seed_products_and_extensions.sql` — Newsletter table, campaign banners, and 14 luxury products with images, variants, and inventory.

## 3. Bootstrap the Owner-Only Admin Account

Owner credentials are **never** hardcoded in frontend code. To create your initial owner account with a strong initial password (which the owner can change later inside `/admin` → **Security**):

```bash
# Set ADMIN_INITIAL_EMAIL, ADMIN_INITIAL_PASSWORD, and SUPABASE_SERVICE_ROLE_KEY in .env (server-only, never VITE_*)
node --env-file=.env scripts/bootstrap-owner.mjs
```

## 4. Deploy Supabase Edge Functions & Secrets

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase secrets set \
  RAZORPAY_KEY_ID=rzp_live_or_test_id \
  RAZORPAY_KEY_SECRET=your_secret \
  RAZORPAY_WEBHOOK_SECRET=your_webhook_secret \
  SHIPROCKET_EMAIL=api@yourdomain.com \
  SHIPROCKET_PASSWORD=your_shiprocket_api_password \
  SHIPROCKET_WEBHOOK_TOKEN=your_webhook_token

npx supabase functions deploy create-razorpay-order
npx supabase functions deploy verify-razorpay-payment
npx supabase functions deploy razorpay-webhook --no-verify-jwt
npx supabase functions deploy shiprocket-dispatch
npx supabase functions deploy tracking-events --no-verify-jwt
```

Configure webhook URLs:
- **Razorpay Webhook**: `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook` (events: `payment.captured`, `payment.failed`)
- **Shiprocket Webhook**: `https://<project-ref>.supabase.co/functions/v1/tracking-events` (header `x-api-key: <SHIPROCKET_WEBHOOK_TOKEN>`)

## 5. Deploy to Cloudflare Pages

1. Push repository to GitHub (`.env` is gitignored).
2. In Cloudflare Pages, connect the GitHub repo:
   - Build command: `npm run build`
   - Output directory: `dist`
   - SPA routing is handled automatically by `public/_redirects`.
3. Add Cloudflare Pages environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_RAZORPAY_KEY_ID`
4. Set your Cloudflare Pages domain as the **Site URL** and **Redirect URL** in Supabase Dashboard → Authentication → URL Configuration.
