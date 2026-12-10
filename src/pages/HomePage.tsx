import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  ChevronRight,
  Lock,
  RefreshCw,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/useStore';
import { ProductCard } from '../components/ProductCard';

export const HomePage: React.FC = () => {
  const { publishedProducts, categories, heroBanner, banners, reviews, loadingCatalog } = useStore();
  const [homeTab, setHomeTab] = useState<'new' | 'trending' | 'bestsellers' | 'discounted'>('new');
  const navigate = useNavigate();

  const seasonalBanner = banners.find((b) => b.slot === 'seasonal' && b.is_active);
  const accessoriesBanner = banners.find((b) => b.slot === 'accessories_spotlight' && b.is_active);

  const tabProducts = publishedProducts
    .filter((p) => {
      if (homeTab === 'new') return p.is_new_arrival;
      if (homeTab === 'trending') return p.is_trending;
      if (homeTab === 'bestsellers') return p.is_bestseller;
      return p.discount_percentage >= 15;
    })
    .slice(0, 8);

  const featuredClothing = publishedProducts
    .filter((p) => p.department === 'clothing' && (p.is_featured || p.is_bestseller))
    .slice(0, 4);

  const featuredAccessories = publishedProducts
    .filter((p) => p.department === 'accessories')
    .slice(0, 4);

  return (
    <div>
      {/* Editorial Full-Bleed Hero Banner */}
      <section className="relative min-h-[70vh] sm:min-h-[80vh] flex items-center overflow-hidden border-b border-white/10">
        <img
          src={heroBanner.image_url}
          alt={heroBanner.title}
          className="absolute inset-0 w-full h-full object-cover object-center scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0D] via-[#0B0B0D]/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-transparent to-[#0B0B0D]/30" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 w-full">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="max-w-2xl"
          >
            {heroBanner.badge && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#C5A059]/15 border border-[#C5A059]/40 text-[#C5A059] text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.2em] mb-5 max-w-full">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{heroBanner.badge}</span>
              </div>
            )}
            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-semibold text-[#F8F6F2] leading-[1.08] tracking-tight mb-5">
              {heroBanner.title}
            </h1>
            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed mb-8 max-w-xl">
              {heroBanner.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                to={heroBanner.cta_link || '/shop'}
                className="px-6 sm:px-7 py-3.5 sm:py-4 bg-[#C5A059] hover:bg-[#d6b26b] text-[#0B0B0D] font-semibold text-xs uppercase tracking-[0.2em] rounded-lg transition-all flex items-center gap-2 shadow-[0_10px_30px_rgba(197,160,89,0.25)]"
              >
                <span>{heroBanner.cta_text || 'Explore Collection'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                to="/shop?dept=accessories"
                className="px-6 sm:px-7 py-3.5 sm:py-4 bg-white/5 hover:bg-white/10 text-[#F8F6F2] border border-white/20 font-medium text-xs uppercase tracking-[0.2em] rounded-lg backdrop-blur-md transition-all"
              >
                Horology & Leather
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Luxury Pillars Strip */}
      <section className="bg-[#111114] border-b border-white/10 py-6 px-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
          {[
            { icon: Award, title: 'Sartorial Craft', desc: 'Italian fabrics & Japanese selvedge' },
            { icon: Lock, title: 'Prepaid Exclusive', desc: '256-bit encrypted online checkout' },
            { icon: Truck, title: 'White-Glove Dispatch', desc: 'Real-time AWB courier tracking' },
            { icon: RefreshCw, title: '14-Day Atelier Exchange', desc: 'Complimentary size & fit concierge' },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.title} className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#C5A059]/10 border border-[#C5A059]/30 flex items-center justify-center text-[#C5A059] shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-[#F8F6F2] uppercase tracking-wider">{pillar.title}</p>
                  <p className="text-neutral-400 mt-0.5">{pillar.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Curated Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold">
              Curated Departments
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mt-1">
              Shop By Category
            </h2>
          </div>
          <Link
            to="/shop"
            className="text-xs uppercase tracking-widest text-[#C5A059] hover:underline flex items-center gap-1.5"
          >
            View Full Directory <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-6">
          {[
            {
              title: 'Tailored Jackets & Coats',
              cat: 'Jackets',
              dept: 'clothing',
              img: 'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=700&q=80',
            },
            {
              title: 'Luxury Timepieces',
              cat: 'Watches',
              dept: 'accessories',
              img: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=700&q=80',
            },
            {
              title: 'Ceremonial Ethnic',
              cat: 'Ethnic wear',
              dept: 'clothing',
              img: 'https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=700&q=80',
            },
            {
              title: 'Full-Grain Leather Goods',
              cat: 'Bags',
              dept: 'accessories',
              img: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=80',
            },
          ].map((card) => (
            <div
              key={card.title}
              onClick={() => navigate(`/shop?dept=${card.dept}&category=${encodeURIComponent(card.cat)}`)}
              className="group relative aspect-[4/5] rounded-2xl overflow-hidden border border-white/10 cursor-pointer"
            >
              <img
                src={card.img}
                alt={card.title}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/30 to-transparent" />
              <div className="absolute bottom-3.5 left-3.5 right-3.5">
                <span className="text-[10px] uppercase tracking-widest text-[#C5A059] block mb-0.5">
                  {card.dept}
                </span>
                <h3 className="font-serif text-base sm:text-xl text-[#F8F6F2] group-hover:text-[#C5A059] transition-colors">
                  {card.title}
                </h3>
              </div>
            </div>
          ))}
        </div>

        {/* All Category Quick Pills */}
        <div className="mt-7 flex flex-wrap gap-2">
          {categories
            .filter((c) => c.is_active)
            .map((cat) => (
              <Link
                key={cat.id}
                to={`/shop?category=${encodeURIComponent(cat.name)}`}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-[#141418] hover:bg-[#C5A059] text-neutral-300 hover:text-[#0B0B0D] border border-white/10 text-xs transition-colors"
              >
                {cat.name}
              </Link>
            ))}
        </div>
      </section>

      {/* Tabbed Collection Showcase (New Arrivals, Trending, Best Sellers, Discounted) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 mb-10">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold">
              The Edit
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mt-1">
              Curated Highlights
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5 bg-[#141418] p-1.5 rounded-xl border border-white/10">
            {[
              { id: 'new', label: 'New Arrivals' },
              { id: 'trending', label: 'Trending Now' },
              { id: 'bestsellers', label: 'Best Sellers' },
              { id: 'discounted', label: 'Privileges & Offers' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setHomeTab(tab.id as typeof homeTab)}
                className={`px-3 sm:px-3.5 py-2 rounded-lg text-xs font-medium transition-all ${
                  homeTab === tab.id
                    ? 'bg-[#C5A059] text-[#0B0B0D] font-semibold'
                    : 'text-neutral-400 hover:text-[#F8F6F2]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loadingCatalog ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="aspect-[3/4] rounded-xl bg-[#141418] border border-white/10 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {tabProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Seasonal Campaign Spotlight (Admin-Manageable Banner) */}
      {seasonalBanner && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="relative rounded-3xl overflow-hidden border border-white/15 min-h-[300px] sm:min-h-[360px] flex items-center">
            <img
              src={seasonalBanner.image_url}
              alt={seasonalBanner.title}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0D] via-[#0B0B0D]/80 to-transparent" />
            <div className="relative z-10 p-7 sm:p-12 max-w-xl">
              {seasonalBanner.badge && (
                <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold block mb-2">
                  {seasonalBanner.badge}
                </span>
              )}
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mb-3">
                {seasonalBanner.title}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed mb-6">
                {seasonalBanner.subtitle}
              </p>
              <Link
                to={seasonalBanner.cta_link || '/shop'}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#C5A059] hover:bg-[#d6b26b] text-[#0B0B0D] font-semibold text-xs uppercase tracking-widest rounded-lg"
              >
                {seasonalBanner.cta_text || 'Explore Seasonal Edit'}
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Featured Clothing Collection */}
      {featuredClothing.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold">
                Tailored Apparel
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mt-1">
                Featured Clothing
              </h2>
            </div>
            <Link
              to="/shop?dept=clothing"
              className="text-xs uppercase tracking-widest text-[#C5A059] hover:underline flex items-center gap-1"
            >
              Shop Clothing <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {featuredClothing.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Editorial Accessories Spotlight */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="relative rounded-3xl overflow-hidden border border-[#C5A059]/30 bg-[#141418] grid grid-cols-1 lg:grid-cols-2">
          <div className="p-7 sm:p-12 lg:p-16 flex flex-col justify-center">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold mb-3">
              {accessoriesBanner?.badge || 'Horology & Leather Atelier'}
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#F8F6F2] leading-tight mb-5">
              {accessoriesBanner?.title || 'Details That Define Distinction'}
            </h2>
            <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed mb-8">
              {accessoriesBanner?.subtitle ||
                'From 24-jewel sapphire-crystal chronographs to vegetable-tanned Florentine leather weekenders, explore accessories engineered to age with character.'}
            </p>
            <div>
              <Link
                to={accessoriesBanner?.cta_link || '/shop?dept=accessories'}
                className="inline-block px-6 py-3.5 bg-[#C5A059] hover:bg-[#d6b26b] text-[#0B0B0D] font-semibold text-xs uppercase tracking-widest rounded-lg transition-colors"
              >
                {accessoriesBanner?.cta_text || 'Explore Accessories'}
              </Link>
            </div>
          </div>
          <div className="relative min-h-[260px] lg:min-h-[400px]">
            <img
              src={
                accessoriesBanner?.image_url ||
                'https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?auto=format&fit=crop&w=1000&q=85'
              }
              alt="Luxury Men's Accessories"
              loading="lazy"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#141418] via-transparent to-transparent" />
          </div>
        </div>
      </section>

      {/* Featured Accessories Grid */}
      {featuredAccessories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold">
                Fine Finishing
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mt-1">
                Featured Accessories
              </h2>
            </div>
            <Link
              to="/shop?dept=accessories"
              className="text-xs uppercase tracking-widest text-[#C5A059] hover:underline flex items-center gap-1"
            >
              Shop Accessories <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {featuredAccessories.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Verified Client Testimonials */}
      <section className="bg-[#101013] border-y border-white/10 py-14 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold">
              Client Endorsements
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mt-2">
              Verified Patron Reviews
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews
              .filter((r) => r.is_approved)
              .slice(0, 3)
              .map((rev) => {
                const prod = publishedProducts.find(
                  (p) => p.id === rev.product_id || p.slug === rev.product_id
                );
                return (
                  <div
                    key={rev.id}
                    className="p-6 rounded-2xl bg-[#16161A] border border-white/10 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-1 text-[#C5A059]">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star key={idx} className="w-4 h-4 fill-[#C5A059]" />
                          ))}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded">
                          <CheckCircle2 className="w-3 h-3" /> Verified Buyer
                        </span>
                      </div>
                      <h4 className="font-serif text-xl text-[#F8F6F2] mb-2">“{rev.title}”</h4>
                      <p className="text-xs text-neutral-300 leading-relaxed mb-6">{rev.comment}</p>
                    </div>
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-[#F8F6F2] truncate">
                        {rev.user_name}
                        {rev.location && (
                          <span className="text-neutral-400 font-normal"> • {rev.location}</span>
                        )}
                      </span>
                      {prod && (
                        <span className="text-[#C5A059] truncate max-w-[160px] shrink-0">{prod.name}</span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </section>
    </div>
  );
};
