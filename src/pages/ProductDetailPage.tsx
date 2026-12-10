import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  Edit3,
  Layers,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/useStore';
import { COLOR_MAP, formatINR } from '../data/seedCatalog';
import { ProductCard } from '../components/ProductCard';
import type { ProductWithDetails } from '../types/database';

const ProductDetailContent: React.FC<{ product: ProductWithDetails }> = ({ product }) => {
  const navigate = useNavigate();
  const {
    publishedProducts,
    addToCart,
    setSizeGuideOpen,
    reviews,
    orders,
    user,
    profile,
    addReview,
    editReview,
    deleteReview,
  } = useStore();

  const [imgIdx, setImgIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'Free Size');
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || 'Obsidian Black');
  const [qty, setQty] = useState(1);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50, active: false });

  // Review state
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product.id]);

  const productReviews = reviews.filter((r) => r.product_id === product.id && r.is_approved);
  const myExistingReview = user ? productReviews.find((r) => r.user_id === user.id) : undefined;

  const isVerifiedBuyer =
    Boolean(user) &&
    orders.some(
      (o) =>
        o.items.some((i) => i.product_id === product.id) &&
        ['Order Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'].includes(
          o.status
        )
    );

  const selectedVariant = product.variants.find(
    (v) => v.size === selectedSize && v.color === selectedColor
  );
  const effectiveStock = selectedVariant?.stock_quantity ?? product.total_stock;

  const handleBuyNow = () => {
    if (effectiveStock <= 0) return;
    addToCart(product, selectedSize, selectedColor, qty, false);
    navigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !revTitle.trim() || !revComment.trim()) return;
    if (editingReviewId) {
      await editReview(editingReviewId, revRating, revTitle, revComment);
      setEditingReviewId(null);
    } else {
      await addReview({
        product_id: product.id,
        user_id: user.id,
        user_name: profile?.full_name || user.email || 'Verified Patron',
        rating: revRating,
        title: revTitle,
        comment: revComment,
        is_verified_purchase: true,
        is_approved: true,
      });
    }
    setRevTitle('');
    setRevComment('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <button
        onClick={() => navigate('/shop')}
        className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-neutral-400 hover:text-[#C5A059] mb-6 sm:mb-8 transition-colors"
      >
        <ChevronLeft className="w-4 h-4" /> Back to Collection
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Left: Multi-Image Gallery with Zoom */}
        <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-3.5 sm:gap-4">
          <div className="flex sm:flex-col gap-3 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
            {product.images.map((img, idx) => (
              <button
                key={img.id || idx}
                onClick={() => setImgIdx(idx)}
                className={`w-16 h-20 sm:w-20 sm:h-24 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                  imgIdx === idx ? 'border-[#C5A059] scale-105' : 'border-white/10 opacity-60 hover:opacity-100'
                }`}
              >
                <img src={img.image_url} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>

          <div
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomPos({ x, y, active: true });
            }}
            onMouseLeave={() => setZoomPos((p) => ({ ...p, active: false }))}
            className="relative flex-1 aspect-[3/4] rounded-2xl overflow-hidden bg-[#141418] border border-white/10 cursor-zoom-in"
          >
            <img
              src={product.images[imgIdx]?.image_url || product.images[0]?.image_url}
              alt={product.name}
              style={
                zoomPos.active
                  ? { transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`, transform: 'scale(1.65)' }
                  : { transform: 'scale(1)' }
              }
              className="w-full h-full object-cover transition-transform duration-200 ease-out"
            />
            <span className="hidden sm:inline-block absolute bottom-4 right-4 px-3 py-1.5 rounded-full bg-[#0B0B0D]/80 backdrop-blur-md border border-white/15 text-[10px] uppercase tracking-widest text-neutral-300 pointer-events-none">
              Hover to Inspect Fabric
            </span>
          </div>
        </div>

        {/* Right: Details & Purchase */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs uppercase tracking-[0.22em] text-[#C5A059] font-semibold">
              {product.category_name} {product.sub_tag ? `• ${product.sub_tag}` : ''}
            </span>
            <div className="flex items-center gap-1.5 text-xs text-[#C5A059]">
              <Star className="w-4 h-4 fill-[#C5A059]" />
              <span className="font-semibold">{Number(product.avg_rating).toFixed(1)}</span>
              <span className="text-neutral-400">({product.review_count})</span>
            </div>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] leading-tight mb-4">
            {product.name}
          </h1>

          <div className="flex items-baseline gap-3 pb-6 border-b border-white/10 flex-wrap">
            <span className="text-2xl sm:text-3xl font-bold text-[#F8F6F2]">
              {formatINR(product.discounted_price)}
            </span>
            {product.original_price > product.discounted_price && (
              <>
                <span className="text-base text-neutral-500 line-through">
                  {formatINR(product.original_price)}
                </span>
                <span className="px-2.5 py-0.5 rounded bg-[#C5A059]/20 text-[#C5A059] text-xs font-semibold">
                  Save {product.discount_percentage}%
                </span>
              </>
            )}
          </div>

          <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed my-6">{product.description}</p>

          {/* Color Selector */}
          <div className="mb-6">
            <span className="text-xs uppercase tracking-wider text-neutral-400 block mb-2.5">
              Color: <strong className="text-[#F8F6F2]">{selectedColor}</strong>
            </span>
            <div className="flex flex-wrap gap-2.5">
              {product.colors.map((col) => (
                <button
                  key={col}
                  onClick={() => setSelectedColor(col)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs transition-all ${
                    selectedColor === col
                      ? 'border-[#C5A059] bg-[#C5A059]/10 text-[#F8F6F2]'
                      : 'border-white/10 bg-[#141418] text-neutral-400 hover:border-white/30'
                  }`}
                >
                  <span
                    style={{ backgroundColor: COLOR_MAP[col] || '#666' }}
                    className="w-4 h-4 rounded-full border border-white/30"
                  />
                  {col}
                </button>
              ))}
            </div>
          </div>

          {/* Size Selector */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs uppercase tracking-wider text-neutral-400">
                Select Size: <strong className="text-[#F8F6F2]">{selectedSize}</strong>
              </span>
              <button
                onClick={() => setSizeGuideOpen(true)}
                className="text-xs text-[#C5A059] hover:underline flex items-center gap-1"
              >
                <Layers className="w-3.5 h-3.5" /> Size Guide
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((sz) => (
                <button
                  key={sz}
                  onClick={() => setSelectedSize(sz)}
                  className={`min-w-[3rem] px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                    selectedSize === sz
                      ? 'bg-[#C5A059] text-[#0B0B0D] border-[#C5A059]'
                      : 'bg-[#141418] text-[#F8F6F2] border-white/15 hover:border-[#C5A059]/60'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Stock Availability */}
          <div className="mb-6 flex items-center gap-2 text-xs">
            {effectiveStock > 5 ? (
              <span className="flex items-center gap-2 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                In Stock ({effectiveStock} pieces ready for dispatch)
              </span>
            ) : effectiveStock > 0 ? (
              <span className="flex items-center gap-2 text-amber-400 font-medium">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                Low Stock: Only {effectiveStock} left
              </span>
            ) : (
              <span className="flex items-center gap-2 text-red-400 font-semibold">
                <XCircle className="w-4 h-4" /> Currently Out of Stock
              </span>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="flex flex-col sm:flex-row gap-3 mb-8">
            <div className="flex items-center justify-between bg-[#141418] border border-white/15 rounded-xl px-3 py-2 sm:w-32">
              <button
                disabled={effectiveStock === 0 || qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-1 text-neutral-400 hover:text-white disabled:opacity-30"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold">{effectiveStock === 0 ? 0 : qty}</span>
              <button
                disabled={effectiveStock === 0 || qty >= effectiveStock}
                onClick={() => setQty((q) => Math.min(effectiveStock, q + 1))}
                className="p-1 text-neutral-400 hover:text-white disabled:opacity-30"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              disabled={effectiveStock === 0}
              onClick={() => addToCart(product, selectedSize, selectedColor, qty, true)}
              className="flex-1 py-3.5 px-6 rounded-xl bg-[#16161A] hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed text-[#F8F6F2] border border-[#C5A059]/60 font-semibold text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4 text-[#C5A059]" />
              Add to Bag
            </button>

            <button
              disabled={effectiveStock === 0}
              onClick={handleBuyNow}
              className="flex-1 py-3.5 px-6 rounded-xl bg-[#C5A059] hover:bg-[#d6b26b] disabled:opacity-40 disabled:cursor-not-allowed text-[#0B0B0D] font-bold text-xs uppercase tracking-widest transition-all"
            >
              {effectiveStock === 0 ? 'Sold Out' : 'Buy Now'}
            </button>
          </div>

          {/* Specifications */}
          <div className="p-5 rounded-2xl bg-[#121216] border border-white/10 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-[#C5A059]">
              Atelier Specifications
            </h4>
            <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
              {Object.entries(product.specs || {}).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-neutral-500">{k}</dt>
                  <dd className="text-[#F8F6F2] font-medium mt-0.5">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Verified Reviews */}
      <div className="mt-16 pt-12 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-4">
          <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F8F6F2]">
            Verified Patron Reviews ({productReviews.length})
          </h3>
          {productReviews.length === 0 ? (
            <p className="text-xs text-neutral-400">
              No written reviews yet for this piece. Verified purchasers may submit the inaugural critique.
            </p>
          ) : (
            productReviews.map((rev) => (
              <div key={rev.id} className="p-5 rounded-2xl bg-[#121216] border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-[#C5A059]">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-[#C5A059]" />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Verified • {rev.created_at.split('T')[0]}
                    </span>
                    {user?.id === rev.user_id && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingReviewId(rev.id);
                            setRevRating(rev.rating);
                            setRevTitle(rev.title);
                            setRevComment(rev.comment);
                          }}
                          className="p-1 text-neutral-400 hover:text-[#C5A059]"
                          title="Edit your review"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteReview(rev.id)}
                          className="p-1 text-neutral-400 hover:text-red-400"
                          title="Delete your review"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <h4 className="font-serif text-lg text-[#F8F6F2]">{rev.title}</h4>
                <p className="text-xs text-neutral-300 leading-relaxed">{rev.comment}</p>
                <p className="text-[11px] text-neutral-500 pt-1">— {rev.user_name}</p>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059] mb-2">
              {editingReviewId ? 'Edit Your Verified Critique' : 'Submit Verified Critique'}
            </h4>
            {isVerifiedBuyer && (!myExistingReview || editingReviewId) ? (
              <form onSubmit={handleReviewSubmit} className="space-y-3.5 text-xs">
                <p className="text-emerald-400 text-[11px] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified purchase detected in your order history.
                </p>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} type="button" onClick={() => setRevRating(star)} className="p-1">
                      <Star
                        className={`w-5 h-5 ${
                          star <= revRating ? 'fill-[#C5A059] text-[#C5A059]' : 'text-neutral-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <input
                  required
                  placeholder="Headline (e.g., Exceptional tailoring & fabric)"
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Share your experience regarding fit, fabric weight, and craftsmanship..."
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-[#C5A059] text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl"
                  >
                    {editingReviewId ? 'Update Review' : 'Publish Verified Review'}
                  </button>
                  {editingReviewId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReviewId(null);
                        setRevTitle('');
                        setRevComment('');
                      }}
                      className="px-4 py-3 bg-white/10 text-[#F8F6F2] rounded-xl"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : myExistingReview ? (
              <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 text-xs text-neutral-300">
                You have already submitted a verified review for this piece. Use the edit icon on your review to
                update it.
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 text-xs text-neutral-400 leading-relaxed">
                To preserve authenticity, only signed-in patrons who have purchased{' '}
                <strong className="text-[#F8F6F2]">{product.name}</strong> may submit a verified rating and review.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Products */}
      <div className="mt-16 pt-12 border-t border-white/10">
        <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F8F6F2] mb-6">
          Complete The Look
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
          {publishedProducts
            .filter((p) => p.id !== product.id)
            .slice(0, 4)
            .map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
        </div>
      </div>
    </div>
  );
};

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { publishedProducts } = useStore();

  const product = useMemo(
    () => publishedProducts.find((p) => p.slug === slug || p.id === slug),
    [publishedProducts, slug]
  );

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#F8F6F2] mb-3">Piece Not Found</h1>
        <p className="text-xs text-neutral-400 mb-6">
          This garment or accessory may have been archived from our seasonal catalog.
        </p>
        <Link
          to="/shop"
          className="px-6 py-3 bg-[#C5A059] text-[#0B0B0D] text-xs font-bold uppercase tracking-widest rounded-xl"
        >
          Browse Collection
        </Link>
      </div>
    );
  }

  return <ProductDetailContent key={product.id} product={product} />;
};
