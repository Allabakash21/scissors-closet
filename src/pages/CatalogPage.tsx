import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Filter, Scissors, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/useStore';
import { COLOR_MAP, formatINR } from '../data/seedCatalog';
import { ProductCard } from '../components/ProductCard';
import type { Category } from '../types/database';

interface FilterPanelProps {
  selectedDept: 'all' | 'clothing' | 'accessories';
  setSelectedDept: (d: 'all' | 'clothing' | 'accessories') => void;
  selectedCategory: string;
  setSelectedCategory: (c: string) => void;
  visibleCategories: Category[];
  maxPrice: number;
  setMaxPrice: (p: number) => void;
  selectedSize: string;
  setSelectedSize: (s: string) => void;
  selectedColor: string;
  setSelectedColor: (c: string) => void;
  inStockOnly: boolean;
  setInStockOnly: (b: boolean) => void;
  resetFilters: () => void;
}

const FilterPanel: React.FC<FilterPanelProps> = ({
  selectedDept,
  setSelectedDept,
  selectedCategory,
  setSelectedCategory,
  visibleCategories,
  maxPrice,
  setMaxPrice,
  selectedSize,
  setSelectedSize,
  selectedColor,
  setSelectedColor,
  inStockOnly,
  setInStockOnly,
  resetFilters,
}) => (
  <div className="space-y-6">
    <div className="flex items-center justify-between">
      <span className="text-xs font-semibold uppercase tracking-widest text-[#C5A059] flex items-center gap-2">
        <Filter className="w-3.5 h-3.5" /> Refine Selection
      </span>
      <button onClick={resetFilters} className="text-[11px] text-neutral-400 hover:text-white underline">
        Reset
      </button>
    </div>

    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-3">Department</h4>
      <div className="grid grid-cols-3 gap-1.5 bg-[#0B0B0D] p-1 rounded-lg border border-white/10">
        {(['all', 'clothing', 'accessories'] as const).map((grp) => (
          <button
            key={grp}
            onClick={() => {
              setSelectedDept(grp);
              setSelectedCategory('All');
            }}
            className={`py-1.5 rounded text-[11px] capitalize font-medium transition-colors ${
              selectedDept === grp ? 'bg-[#C5A059] text-[#0B0B0D]' : 'text-neutral-400 hover:text-white'
            }`}
          >
            {grp}
          </button>
        ))}
      </div>
    </div>

    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-3">Category</h4>
      <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
        <button
          onClick={() => setSelectedCategory('All')}
          className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors ${
            selectedCategory === 'All'
              ? 'bg-[#C5A059]/20 text-[#C5A059] font-semibold'
              : 'text-neutral-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          All Categories
        </button>
        {visibleCategories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.name)}
            className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors ${
              selectedCategory === cat.name
                ? 'bg-[#C5A059]/20 text-[#C5A059] font-semibold'
                : 'text-neutral-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>
    </div>

    <div>
      <div className="flex items-center justify-between text-xs mb-2">
        <span className="font-semibold uppercase tracking-wider text-neutral-300">Max Price</span>
        <span className="text-[#C5A059] font-semibold">{formatINR(maxPrice)}</span>
      </div>
      <input
        type="range"
        min={2000}
        max={50000}
        step={500}
        value={maxPrice}
        onChange={(e) => setMaxPrice(Number(e.target.value))}
        className="w-full accent-[#C5A059] cursor-pointer"
      />
      <div className="flex justify-between text-[10px] text-neutral-500 mt-1">
        <span>₹2,000</span>
        <span>₹50,000</span>
      </div>
    </div>

    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-3">Size</h4>
      <div className="flex flex-wrap gap-1.5">
        {['All', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'].map((sz) => (
          <button
            key={sz}
            onClick={() => setSelectedSize(sz)}
            className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
              selectedSize === sz
                ? 'bg-[#C5A059] text-[#0B0B0D] border-[#C5A059] font-semibold'
                : 'bg-[#0B0B0D] text-neutral-300 border-white/10 hover:border-white/30'
            }`}
          >
            {sz}
          </button>
        ))}
      </div>
    </div>

    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-3">Color Palette</h4>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSelectedColor('All')}
          className={`px-2.5 py-1 rounded text-[11px] border ${
            selectedColor === 'All' ? 'border-[#C5A059] text-[#C5A059]' : 'border-white/10 text-neutral-400'
          }`}
        >
          All
        </button>
        {Object.entries(COLOR_MAP).map(([cName, hex]) => (
          <button
            key={cName}
            onClick={() => setSelectedColor(cName)}
            title={cName}
            style={{ backgroundColor: hex }}
            className={`w-6 h-6 rounded-full border-2 transition-transform ${
              selectedColor === cName ? 'border-[#C5A059] scale-110 ring-2 ring-[#C5A059]/40' : 'border-white/25'
            }`}
          />
        ))}
      </div>
    </div>

    <label className="flex items-center justify-between pt-3 border-t border-white/10 cursor-pointer">
      <span className="text-xs text-neutral-300">In Stock Ready to Ship</span>
      <input
        type="checkbox"
        checked={inStockOnly}
        onChange={(e) => setInStockOnly(e.target.checked)}
        className="w-4 h-4 accent-[#C5A059] rounded"
      />
    </label>
  </div>
);

const ITEMS_PER_PAGE = 9;

export const CatalogPage: React.FC = () => {
  const { publishedProducts, categories, searchQuery, setSearchQuery, loadingCatalog } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlDept = searchParams.get('dept');
  const urlCat = searchParams.get('category');

  const [selectedDept, setSelectedDept] = useState<'all' | 'clothing' | 'accessories'>(() =>
    urlDept === 'clothing' || urlDept === 'accessories' ? urlDept : 'all'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(() => urlCat || 'All');
  const [selectedSize, setSelectedSize] = useState<string>('All');
  const [selectedColor, setSelectedColor] = useState<string>('All');
  const [maxPrice, setMaxPrice] = useState<number>(50000);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'popularity'>('featured');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [page, setPage] = useState(1);

  const handleSetDept = (dept: 'all' | 'clothing' | 'accessories') => {
    setSelectedDept(dept);
    setSelectedCategory('All');
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (dept === 'all') next.delete('dept');
    else next.set('dept', dept);
    next.delete('category');
    setSearchParams(next);
  };

  const handleSetCategory = (cat: string) => {
    setSelectedCategory(cat);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (cat === 'All') next.delete('category');
    else next.set('category', cat);
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSelectedDept('all');
    setSelectedCategory('All');
    setSelectedSize('All');
    setSelectedColor('All');
    setMaxPrice(50000);
    setInStockOnly(false);
    setSearchQuery('');
    setPage(1);
    setSearchParams({});
  };

  const activeDept = urlDept === 'clothing' || urlDept === 'accessories' ? urlDept : selectedDept;
  const activeCat = urlCat || selectedCategory;

  const filteredProducts = useMemo(() => {
    let list = [...publishedProducts];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category_name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    if (activeDept !== 'all') {
      list = list.filter((p) => p.department === activeDept);
    }

    if (activeCat !== 'All') {
      list = list.filter((p) => p.category_name === activeCat);
    }

    if (selectedSize !== 'All') {
      list = list.filter((p) => p.sizes.includes(selectedSize));
    }

    if (selectedColor !== 'All') {
      list = list.filter((p) => p.colors.includes(selectedColor));
    }

    list = list.filter((p) => p.discounted_price <= maxPrice);

    if (inStockOnly) {
      list = list.filter((p) => p.total_stock > 0);
    }

    switch (sortBy) {
      case 'price-asc':
        list.sort((a, b) => a.discounted_price - b.discounted_price);
        break;
      case 'price-desc':
        list.sort((a, b) => b.discounted_price - a.discounted_price);
        break;
      case 'popularity':
        list.sort((a, b) => b.review_count - a.review_count);
        break;
      default:
        list.sort((a, b) => (b.is_bestseller ? 1 : 0) - (a.is_bestseller ? 1 : 0));
    }

    return list;
  }, [
    publishedProducts,
    searchQuery,
    activeDept,
    activeCat,
    selectedSize,
    selectedColor,
    maxPrice,
    inStockOnly,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const visibleCategories = categories.filter(
    (c) => c.is_active && (activeDept === 'all' || c.department === activeDept)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-white/10">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400 mb-2">
            <Link to="/" className="hover:text-[#C5A059]">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#C5A059] capitalize">
              {activeDept === 'all' ? 'All Collections' : `Men's ${activeDept}`}
            </span>
            {activeCat !== 'All' && (
              <>
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="text-[#F8F6F2]">{activeCat}</span>
              </>
            )}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2]">
            {activeCat !== 'All'
              ? activeCat
              : activeDept === 'clothing'
              ? "Men's Tailored & Casual Clothing"
              : activeDept === 'accessories'
              ? "Men's Luxury Accessories"
              : 'Complete Atelier Catalog'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden px-4 py-2.5 rounded-lg bg-[#16161A] border border-white/15 text-xs font-medium flex items-center gap-2"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#C5A059]" />
            Filters
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-400 hidden sm:inline">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="bg-[#16161A] border border-white/15 rounded-lg px-3 py-2.5 text-xs text-[#F8F6F2] outline-none focus:border-[#C5A059]"
            >
              <option value="featured">Featured & Bestsellers</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="popularity">Most Popular</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        <aside className="hidden lg:block">
          <div className="p-5 rounded-2xl bg-[#121216] border border-white/10 sticky top-24">
            <FilterPanel
              selectedDept={activeDept}
              setSelectedDept={handleSetDept}
              selectedCategory={activeCat}
              setSelectedCategory={handleSetCategory}
              visibleCategories={visibleCategories}
              maxPrice={maxPrice}
              setMaxPrice={(p) => {
                setMaxPrice(p);
                setPage(1);
              }}
              selectedSize={selectedSize}
              setSelectedSize={(s) => {
                setSelectedSize(s);
                setPage(1);
              }}
              selectedColor={selectedColor}
              setSelectedColor={(c) => {
                setSelectedColor(c);
                setPage(1);
              }}
              inStockOnly={inStockOnly}
              setInStockOnly={(b) => {
                setInStockOnly(b);
                setPage(1);
              }}
              resetFilters={resetFilters}
            />
          </div>
        </aside>

        <div className="lg:col-span-3">
          <div className="flex items-center justify-between mb-6 text-xs text-neutral-400">
            <span>
              Showing <strong className="text-[#F8F6F2]">{filteredProducts.length}</strong> curated pieces
            </span>
            {searchQuery && (
              <span>
                Search: <strong className="text-[#C5A059]">"{searchQuery}"</strong>
              </span>
            )}
          </div>

          {loadingCatalog ? (
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[3/4] rounded-xl bg-[#141418] border border-white/10 animate-pulse"
                />
              ))}
            </div>
          ) : paginatedProducts.length > 0 ? (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-6">
                {paginatedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    disabled={safePage <= 1}
                    onClick={() => {
                      setPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-2 rounded-lg bg-[#141418] border border-white/15 disabled:opacity-30 hover:border-[#C5A059]"
                    aria-label="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setPage(i + 1);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`w-9 h-9 rounded-lg text-xs font-semibold border transition-colors ${
                        safePage === i + 1
                          ? 'bg-[#C5A059] text-[#0B0B0D] border-[#C5A059]'
                          : 'bg-[#141418] text-neutral-300 border-white/15 hover:border-[#C5A059]'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                  <button
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      setPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-2 rounded-lg bg-[#141418] border border-white/15 disabled:opacity-30 hover:border-[#C5A059]"
                    aria-label="Next Page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="p-10 sm:p-16 rounded-2xl bg-[#121216] border border-white/10 text-center">
              <Scissors className="w-10 h-10 text-[#C5A059] mx-auto mb-4 opacity-70" />
              <h3 className="font-serif text-2xl text-[#F8F6F2] mb-2">No Pieces Match Your Criteria</h3>
              <p className="text-xs text-neutral-400 max-w-md mx-auto mb-6">
                Adjust your selected size, price ceiling, or category filters to explore our full autumn/winter repertoire.
              </p>
              <button
                onClick={resetFilters}
                className="px-6 py-3 bg-[#C5A059] text-[#0B0B0D] text-xs font-semibold uppercase tracking-widest rounded-lg"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <AnimatePresence>
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFilterOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="relative z-10 w-80 max-w-[85vw] bg-[#111114] border-r border-white/15 h-full p-5 overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
                <span className="text-xs font-bold uppercase tracking-widest text-[#C5A059]">Filters</span>
                <button onClick={() => setMobileFilterOpen(false)} aria-label="Close Filters">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <FilterPanel
                selectedDept={activeDept}
                setSelectedDept={handleSetDept}
                selectedCategory={activeCat}
                setSelectedCategory={handleSetCategory}
                visibleCategories={visibleCategories}
                maxPrice={maxPrice}
                setMaxPrice={setMaxPrice}
                selectedSize={selectedSize}
                setSelectedSize={setSelectedSize}
                selectedColor={selectedColor}
                setSelectedColor={setSelectedColor}
                inStockOnly={inStockOnly}
                setInStockOnly={setInStockOnly}
                resetFilters={resetFilters}
              />
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="w-full mt-6 py-3 bg-[#C5A059] text-[#0B0B0D] font-bold text-xs uppercase tracking-widest rounded-xl"
              >
                Apply Filters ({filteredProducts.length})
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
