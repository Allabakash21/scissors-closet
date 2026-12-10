import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/useStore';
import { COLOR_MAP, formatINR } from '../data/seedCatalog';
import type { ProductWithDetails } from '../types/database';

export const ProductCard: React.FC<{ product: ProductWithDetails }> = ({ product }) => {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const navigate = useNavigate();
  const isWishlisted = wishlist.includes(product.id);
  const discountPct = product.discount_percentage;
  const primaryImg = product.images[0]?.image_url;
  const secondaryImg = product.images[1]?.image_url;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      onClick={() => navigate(`/product/${product.slug}`)}
      className="group relative bg-[#121215] border border-white/10 rounded-xl overflow-hidden cursor-pointer transition-all duration-300 hover:border-[#C5A059]/60 hover:-translate-y-1 hover:shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] flex flex-col"
    >
      {/* Image Canvas */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#18181C]">
        {primaryImg && (
          <img
            src={primaryImg}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
          />
        )}
        {secondaryImg && (
          <img
            src={secondaryImg}
            alt={`${product.name} alternate view`}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
        )}

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5 z-10">
          {product.total_stock === 0 ? (
            <span className="px-2.5 py-1 text-[10px] font-semibold tracking-widest uppercase bg-red-950/90 text-red-200 border border-red-500/30 rounded">
              Sold Out
            </span>
          ) : (
            <>
              {discountPct > 0 && (
                <span className="px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase bg-[#0B0B0D]/90 text-[#C5A059] border border-[#C5A059]/40 rounded">
                  -{discountPct}%
                </span>
              )}
              {product.is_new_arrival && (
                <span className="px-2.5 py-1 text-[10px] font-medium tracking-widest uppercase bg-[#F8F6F2] text-[#0B0B0D] rounded">
                  New
                </span>
              )}
            </>
          )}
        </div>

        {/* Wishlist Toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label="Save to Wishlist"
          className="absolute top-2.5 right-2.5 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#0B0B0D]/75 backdrop-blur-md border border-white/10 flex items-center justify-center text-[#F8F6F2] hover:border-[#C5A059] transition-colors"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isWishlisted ? 'fill-[#C5A059] text-[#C5A059]' : 'text-[#F8F6F2]'
            }`}
          />
        </button>

        {/* Quick Add Overlay (Desktop hover + Mobile touch friendly) */}
        {product.total_stock > 0 && (
          <div className="absolute inset-x-2.5 bottom-2.5 z-10 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-300">
            <button
              onClick={(e) => {
                e.stopPropagation();
                addToCart(product, product.sizes[0] || 'Free Size', product.colors[0] || 'Obsidian Black', 1, true);
              }}
              className="w-full py-2 px-3 bg-[#0B0B0D]/90 hover:bg-[#C5A059] text-[#F8F6F2] hover:text-[#0B0B0D] text-[11px] font-semibold uppercase tracking-widest rounded-lg border border-[#C5A059]/50 backdrop-blur-md transition-colors flex items-center justify-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Quick Add • {product.sizes[0]}</span>
            </button>
          </div>
        )}
      </div>

      {/* Details */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] uppercase tracking-widest text-neutral-400 mb-1">
            <span className="truncate">{product.category_name}</span>
            <span className="flex items-center gap-1 text-[#C5A059] shrink-0">
              <Star className="w-3 h-3 fill-[#C5A059]" />
              {Number(product.avg_rating).toFixed(1)}
            </span>
          </div>
          <h3 className="font-serif text-base text-[#F8F6F2] group-hover:text-[#C5A059] transition-colors line-clamp-1">
            {product.name}
          </h3>
        </div>

        <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-sm font-semibold text-[#F8F6F2]">
              {formatINR(product.discounted_price)}
            </span>
            {product.original_price > product.discounted_price && (
              <span className="text-[11px] text-neutral-500 line-through truncate">
                {formatINR(product.original_price)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {product.colors.slice(0, 3).map((col) => (
              <span
                key={col}
                title={col}
                style={{ backgroundColor: COLOR_MAP[col] || '#555' }}
                className="w-2.5 h-2.5 rounded-full border border-white/25"
              />
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
