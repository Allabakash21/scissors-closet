import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Heart,
  Menu,
  Search,
  Shield,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/useStore';
import { formatINR } from '../data/seedCatalog';

export const Header: React.FC = () => {
  const {
    publishedProducts,
    cartCount,
    wishlist,
    setCartDrawerOpen,
    setWishlistDrawerOpen,
    searchQuery,
    setSearchQuery,
    user,
    isOwner,
    dbNeedsMigration,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const instantResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return publishedProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category_name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [publishedProducts, searchQuery]);

  const isActiveNav = (path: string, dept?: string) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path === '/shop' && location.pathname === '/shop') {
      const currentDept = new URLSearchParams(location.search).get('dept');
      if (!dept && !currentDept) return true;
      return currentDept === dept;
    }
    return location.pathname === path;
  };

  return (
    <>
      {/* Top Privilege Bar */}
      <div className="bg-[#121216] border-b border-white/10 text-[10px] sm:text-[11px] tracking-widest uppercase text-neutral-300 py-2 px-3 sm:px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
            <span className="truncate">
              100% Verified Online Payments Only • Insured Express Shipping Above ₹4,999
            </span>
          </span>
          <span className="hidden md:inline text-[#C5A059] font-medium shrink-0">
            Use Code: SCISSORS15 for 15% Off
          </span>
        </div>
      </div>

      {/* Database Migration Notice (only shown if SQL migrations haven't been run on the Supabase project yet) */}
      {dbNeedsMigration && (
        <div className="bg-amber-950/80 border-b border-amber-500/40 text-amber-100 text-xs py-2 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 flex-wrap">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Connected to Supabase, but database tables are not initialized yet. Run{' '}
                <code className="px-1.5 py-0.5 rounded bg-black/40 font-mono">supabase/migrations/001..004</code> in
                your Supabase SQL Editor to go live.
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Sticky Main Header */}
      <header className="sticky top-0 z-40 bg-[#0B0B0D]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-2 sm:gap-4">
          {/* Mobile Menu Trigger + Brand */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-neutral-300 hover:text-[#C5A059] hover:bg-white/5 shrink-0"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/" className="flex items-center gap-2.5 text-left group min-w-0">
              <img
                src="/logo.png"
                alt="scissors.closet"
                className="h-8 sm:h-10 w-auto object-contain shrink-0 transition-transform group-hover:scale-105"
              />
              <div className="min-w-0">
                <span className="font-serif text-lg sm:text-2xl font-bold tracking-tight text-[#F8F6F2] block leading-none truncate">
                  scissors<span className="text-[#C5A059]">.</span>closet
                </span>
                <span className="text-[8px] sm:text-[9px] uppercase tracking-[0.26em] text-neutral-400 block mt-0.5 truncate">
                  Men’s Luxury Atelier
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-xs font-medium uppercase tracking-widest">
            <Link
              to="/"
              className={`hover:text-[#C5A059] transition-colors ${
                isActiveNav('/') ? 'text-[#C5A059]' : 'text-neutral-300'
              }`}
            >
              Atelier
            </Link>
            <Link
              to="/shop?dept=clothing"
              className={`hover:text-[#C5A059] transition-colors ${
                isActiveNav('/shop', 'clothing') ? 'text-[#C5A059]' : 'text-neutral-300'
              }`}
            >
              Clothing
            </Link>
            <Link
              to="/shop?dept=accessories"
              className={`hover:text-[#C5A059] transition-colors ${
                isActiveNav('/shop', 'accessories') ? 'text-[#C5A059]' : 'text-neutral-300'
              }`}
            >
              Accessories
            </Link>
            <Link
              to="/shop"
              className={`hover:text-[#C5A059] transition-colors ${
                isActiveNav('/shop') ? 'text-[#C5A059]' : 'text-neutral-300'
              }`}
            >
              All Collections
            </Link>
          </nav>

          {/* Desktop & Tablet Live Search */}
          <div className="hidden md:block relative flex-1 max-w-xs xl:max-w-sm">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    navigate('/shop');
                    setSearchFocused(false);
                  }
                }}
                placeholder="Search coats, watches, selvedge..."
                className="w-full bg-[#141418] border border-white/10 focus:border-[#C5A059] rounded-full py-2 pl-10 pr-8 text-xs text-[#F8F6F2] placeholder-neutral-500 outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear Search"
                  className="absolute right-3 text-neutral-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute top-full mt-2 left-0 right-0 bg-[#141418] border border-white/15 rounded-xl shadow-2xl overflow-hidden z-50">
                {instantResults.length > 0 ? (
                  <div>
                    <div className="px-3.5 py-2 text-[10px] uppercase tracking-widest text-neutral-400 border-b border-white/10 flex items-center justify-between">
                      <span>Matching Pieces</span>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchFocused(false);
                        }}
                        aria-label="Close Search Results"
                        className="text-neutral-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {instantResults.map((item) => (
                      <button
                        key={item.id}
                        onMouseDown={() => {
                          setSearchFocused(false);
                          navigate(`/product/${item.slug}`);
                        }}
                        className="w-full flex items-center gap-3 p-2.5 hover:bg-white/5 text-left transition-colors border-b border-white/5 last:border-none"
                      >
                        <img
                          src={item.images[0]?.image_url}
                          alt={item.name}
                          className="w-10 h-12 object-cover rounded shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-[#F8F6F2] truncate">{item.name}</p>
                          <p className="text-[11px] text-neutral-400 truncate">{item.category_name}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#C5A059] shrink-0">
                          {formatINR(item.discounted_price)}
                        </span>
                      </button>
                    ))}
                    <button
                      onMouseDown={() => {
                        setSearchFocused(false);
                        navigate('/shop');
                      }}
                      className="w-full py-2.5 text-center text-[11px] uppercase tracking-widest text-[#C5A059] hover:bg-white/5 font-semibold"
                    >
                      View All Results
                    </button>
                  </div>
                ) : (
                  <div className="p-4 text-center text-xs text-neutral-400">
                    No pieces found matching "{searchQuery}".
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Action Icons */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {isOwner && (
              <Link
                to="/admin"
                title="Owner Admin Dashboard"
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition-all ${
                  location.pathname === '/admin'
                    ? 'bg-[#C5A059] text-[#0B0B0D] border-[#C5A059]'
                    : 'bg-[#16161A] text-[#C5A059] border-[#C5A059]/40 hover:border-[#C5A059]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Owner Admin</span>
              </Link>
            )}

            <Link
              to="/account"
              title={user ? 'My Account & Tracking' : 'Sign In / Register'}
              className={`p-2 rounded-lg border transition-colors ${
                location.pathname === '/account'
                  ? 'bg-white/10 border-[#C5A059] text-[#C5A059]'
                  : 'border-transparent text-neutral-300 hover:text-[#C5A059] hover:bg-white/5'
              }`}
              aria-label="Customer Account"
            >
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
            </Link>

            <button
              onClick={() => setWishlistDrawerOpen(true)}
              title="Saved Wishlist"
              aria-label="Open Wishlist"
              className="relative p-2 rounded-lg text-neutral-300 hover:text-[#C5A059] hover:bg-white/5 transition-colors"
            >
              <Heart className="w-4 h-4 sm:w-5 sm:h-5" />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#C5A059] text-[#0B0B0D] text-[10px] font-bold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setCartDrawerOpen(true)}
              title="Shopping Bag"
              aria-label="Open Shopping Bag"
              className="relative p-2 rounded-lg text-neutral-300 hover:text-[#C5A059] hover:bg-white/5 transition-colors"
            >
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#C5A059] text-[#0B0B0D] text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="relative z-10 w-80 max-w-[85vw] bg-[#111114] border-r border-white/15 h-full p-5 flex flex-col justify-between overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <img
                      src="/logo.png"
                      alt="scissors.closet"
                      className="h-7 w-auto object-contain shrink-0"
                    />
                    <span className="font-serif text-xl font-bold">
                      scissors<span className="text-[#C5A059]">.</span>closet
                    </span>
                  </div>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close Menu"
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Mobile Search */}
                <div className="my-4 relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        navigate('/shop');
                        setMobileMenuOpen(false);
                      }
                    }}
                    placeholder="Search catalog..."
                    className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl py-2 pl-9 pr-3 text-xs text-[#F8F6F2] outline-none focus:border-[#C5A059]"
                  />
                </div>

                <div className="space-y-1.5 text-xs font-medium">
                  <Link
                    to="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-2.5 px-3 rounded-lg hover:bg-white/5"
                  >
                    Atelier Home
                  </Link>
                  <Link
                    to="/shop?dept=clothing"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-2.5 px-3 rounded-lg hover:bg-white/5"
                  >
                    Men’s Clothing
                  </Link>
                  <Link
                    to="/shop?dept=accessories"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-2.5 px-3 rounded-lg hover:bg-white/5"
                  >
                    Men’s Accessories
                  </Link>
                  <Link
                    to="/shop"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-2.5 px-3 rounded-lg hover:bg-white/5"
                  >
                    All Collections
                  </Link>
                  <Link
                    to="/account"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-2.5 px-3 rounded-lg hover:bg-white/5 text-[#C5A059]"
                  >
                    {user ? 'My Account & Tracking' : 'Sign In / Create Account'}
                  </Link>
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-2.5 px-3 rounded-lg hover:bg-white/5 text-neutral-400"
                  >
                    Owner Console
                  </Link>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 text-[11px] text-neutral-500">
                Prepaid Online Payments Only • Real Courier Tracking
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
