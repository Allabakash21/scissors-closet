import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/useStore';
import { formatINR } from '../data/seedCatalog';

export const DrawersAndModals: React.FC = () => {
  const {
    toasts,
    cart,
    cartCount,
    cartSubtotal,
    shippingCharge,
    finalPayable,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    updateCartSize,
    updateCartColor,
    removeFromCart,
    wishlist,
    wishlistDrawerOpen,
    setWishlistDrawerOpen,
    products,
    toggleWishlist,
    addToCart,
    sizeGuideOpen,
    setSizeGuideOpen,
  } = useStore();

  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sizeGuideOpen) setSizeGuideOpen(false);
        if (cartDrawerOpen) setCartDrawerOpen(false);
        if (wishlistDrawerOpen) setWishlistDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sizeGuideOpen, cartDrawerOpen, wishlistDrawerOpen, setSizeGuideOpen, setCartDrawerOpen, setWishlistDrawerOpen]);

  return (
    <>
      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={`pointer-events-auto flex items-center gap-3 px-4 py-3.5 rounded-xl border backdrop-blur-xl shadow-2xl ${
                t.type === 'error'
                  ? 'bg-red-950/90 border-red-500/40 text-red-100'
                  : t.type === 'info'
                  ? 'bg-[#16161A]/95 border-white/15 text-[#F8F6F2]'
                  : 'bg-[#141418]/95 border-[#C5A059]/60 text-[#F8F6F2]'
              }`}
            >
              {t.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#C5A059] shrink-0" />
              )}
              <span className="text-xs font-medium leading-relaxed">{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Shopping Bag Drawer */}
      <AnimatePresence>
        {cartDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCartDrawerOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="relative z-10 w-full max-w-md bg-[#111114] border-l border-white/15 h-full flex flex-col shadow-2xl"
            >
              <div className="p-5 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="w-5 h-5 text-[#C5A059]" />
                  <h3 className="font-serif text-xl font-semibold text-[#F8F6F2]">
                    Shopping Bag ({cartCount})
                  </h3>
                </div>
                <button
                  onClick={() => setCartDrawerOpen(false)}
                  className="p-2 rounded-lg text-neutral-400 hover:text-white"
                  aria-label="Close Shopping Bag"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {cart.length === 0 ? (
                  <div className="text-center py-20">
                    <ShoppingBag className="w-12 h-12 text-neutral-600 mx-auto mb-3" />
                    <p className="font-serif text-xl text-[#F8F6F2] mb-1">Your Bag Is Empty</p>
                    <p className="text-xs text-neutral-400 mb-6">
                      Explore our tailored coats, shirts, and automatic watches.
                    </p>
                    <button
                      onClick={() => {
                        setCartDrawerOpen(false);
                        navigate('/shop');
                      }}
                      className="px-6 py-3 bg-[#C5A059] text-[#0B0B0D] text-xs font-bold uppercase tracking-widest rounded-xl"
                    >
                      Explore Collection
                    </button>
                  </div>
                ) : (
                  cart.map((item, idx) => (
                    <div
                      key={`${item.product_id}-${item.size}-${item.color}`}
                      className="p-3.5 rounded-2xl bg-[#16161A] border border-white/10 flex gap-3.5"
                    >
                      <img
                        src={item.product.images[0]?.image_url}
                        alt={item.product.name}
                        className="w-20 h-24 object-cover rounded-xl shrink-0"
                      />
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between gap-2">
                            <h4 className="text-xs font-semibold text-[#F8F6F2] line-clamp-1">
                              {item.product.name}
                            </h4>
                            <button
                              onClick={() => removeFromCart(idx)}
                              className="text-neutral-500 hover:text-red-400"
                              aria-label="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span className="text-[10px] text-neutral-500">Size:</span>
                            <select
                              value={item.size}
                              onChange={(e) => updateCartSize(idx, e.target.value)}
                              className="bg-[#0B0B0D] border border-white/15 rounded px-1.5 py-0.5 text-[11px] text-[#F8F6F2]"
                            >
                              {item.product.sizes.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            <span className="text-[10px] text-neutral-500">Color:</span>
                            <select
                              value={item.color}
                              onChange={(e) => updateCartColor(idx, e.target.value)}
                              className="bg-[#0B0B0D] border border-white/15 rounded px-1.5 py-0.5 text-[11px] text-[#F8F6F2] max-w-[110px]"
                            >
                              {item.product.colors.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-3">
                          <div className="flex items-center gap-2 bg-[#0B0B0D] border border-white/10 rounded-lg px-2 py-1">
                            <button
                              onClick={() => updateCartQty(idx, -1)}
                              className="text-neutral-400 hover:text-white"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-semibold px-1">{item.quantity}</span>
                            <button
                              onClick={() => updateCartQty(idx, 1)}
                              className="text-neutral-400 hover:text-white"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-xs font-bold text-[#C5A059]">
                            {formatINR(item.product.discounted_price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {cart.length > 0 && (
                <div className="p-5 border-t border-white/10 bg-[#0B0B0D] space-y-4">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-neutral-400">
                      <span>Subtotal</span>
                      <span className="text-[#F8F6F2] font-semibold">{formatINR(cartSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-neutral-400">
                      <span>Insured Courier Shipping</span>
                      <span className="text-[#F8F6F2]">
                        {shippingCharge === 0 ? 'FREE' : formatINR(shippingCharge)}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setCartDrawerOpen(false);
                      navigate('/checkout');
                    }}
                    className="w-full py-3.5 bg-[#C5A059] hover:bg-[#d6b26b] text-[#0B0B0D] font-bold text-xs uppercase tracking-widest rounded-xl transition-colors"
                  >
                    Proceed to Secure Checkout • {formatINR(finalPayable)}
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Wishlist Drawer */}
      <AnimatePresence>
        {wishlistDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setWishlistDrawerOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="relative z-10 w-full max-w-md bg-[#111114] border-l border-white/15 h-full flex flex-col shadow-2xl"
            >
              <div className="p-5 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Heart className="w-5 h-5 text-[#C5A059] fill-[#C5A059]" />
                  <h3 className="font-serif text-xl font-semibold text-[#F8F6F2]">
                    Saved Wishlist ({wishlist.length})
                  </h3>
                </div>
                <button
                  onClick={() => setWishlistDrawerOpen(false)}
                  className="p-2 rounded-lg text-neutral-400 hover:text-white"
                  aria-label="Close Wishlist"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
                {wishlist.length === 0 ? (
                  <p className="text-center text-xs text-neutral-400 py-20">
                    No pieces saved yet. Tap the heart icon on any item to curate your wishlist.
                  </p>
                ) : (
                  products
                    .filter((p) => wishlist.includes(p.id))
                    .map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-2xl bg-[#16161A] border border-white/10 flex items-center gap-3.5"
                      >
                        <img
                          src={p.images[0]?.image_url}
                          alt={p.name}
                          className="w-16 h-20 object-cover rounded-xl shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-semibold text-[#F8F6F2] truncate">{p.name}</h4>
                          <p className="text-xs font-bold text-[#C5A059] mt-1">
                            {formatINR(p.discounted_price)}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              disabled={p.total_stock === 0}
                              onClick={() => {
                                addToCart(p, p.sizes[0] || 'Free Size', p.colors[0] || 'Obsidian Black', 1, true);
                                setWishlistDrawerOpen(false);
                              }}
                              className="px-3 py-1 rounded bg-[#C5A059] disabled:opacity-40 text-[#0B0B0D] text-[11px] font-bold"
                            >
                              {p.total_stock === 0 ? 'Sold Out' : 'Move to Bag'}
                            </button>
                            <button
                              onClick={() => toggleWishlist(p.id)}
                              className="text-[11px] text-neutral-400 hover:text-red-400"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Size Guide Modal */}
      <AnimatePresence>
        {sizeGuideOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSizeGuideOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-lg rounded-3xl bg-[#141418] border border-white/15 p-6 sm:p-8 shadow-2xl overflow-x-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-serif text-2xl font-semibold text-[#F8F6F2]">
                  Tailored Men’s Size Chart (Inches)
                </h3>
                <button
                  onClick={() => setSizeGuideOpen(false)}
                  className="text-neutral-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/15 text-[#C5A059]">
                    <th className="py-2.5">Size</th>
                    <th className="py-2.5">Chest</th>
                    <th className="py-2.5">Shoulder</th>
                    <th className="py-2.5">Waist</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-neutral-300">
                  <tr><td className="py-2.5 font-bold">S</td><td>38"</td><td>17.2"</td><td>30"</td></tr>
                  <tr><td className="py-2.5 font-bold">M</td><td>40"</td><td>17.8"</td><td>32"</td></tr>
                  <tr><td className="py-2.5 font-bold">L</td><td>42"</td><td>18.5"</td><td>34"</td></tr>
                  <tr><td className="py-2.5 font-bold">XL</td><td>44"</td><td>19.2"</td><td>36"</td></tr>
                  <tr><td className="py-2.5 font-bold">XXL</td><td>46"</td><td>20.0"</td><td>38"</td></tr>
                </tbody>
              </table>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
