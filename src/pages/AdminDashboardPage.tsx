import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Box,
  CheckCircle2,
  DollarSign,
  Edit3,
  Eye,
  EyeOff,
  FolderKanban,
  ImagePlus,
  Layers,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Star,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/useStore';
import { COLOR_MAP, formatINR } from '../data/seedCatalog';
import type { Banner, Category, OrderStatus, ProductWithDetails } from '../types/database';

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Payment Pending',
  'Payment Successful',
  'Order Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
];

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];

function validateStrongPassword(pwd: string): string | null {
  if (pwd.length < 10) return 'Password must be at least 10 characters long.';
  if (!/[A-Z]/.test(pwd)) return 'Must include at least one uppercase letter.';
  if (!/[a-z]/.test(pwd)) return 'Must include at least one lowercase letter.';
  if (!/[0-9]/.test(pwd)) return 'Must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(pwd)) return 'Must include at least one special character.';
  return null;
}

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const handleCloseGate = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const {
    user,
    isOwner,
    authLoading,
    signIn,
    signOut,
    updatePassword,
    products,
    categories,
    banners,
    coupons,
    reviews,
    orders,
    customers,
    contactMessages,
    upsertProduct,
    deleteProduct,
    uploadProductImage,
    upsertCategory,
    deleteCategory,
    updateOrderStatus,
    triggerShiprocketDispatch,
    upsertBanner,
    deleteBanner,
    toggleCoupon,
    createCoupon,
    deleteCoupon,
    moderateReview,
    deleteReview,
    updateContactMessageStatus,
    notify,
  } = useStore();

  // Owner Auth Gate State (never hardcoded password)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState<number>(0);
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<
    'overview' | 'products' | 'categories' | 'orders' | 'customers' | 'promotions' | 'reviews' | 'security'
  >('overview');

  // Product Editor Modal State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<ProductWithDetails | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProd, setSavingProd] = useState(false);

  // Category Form State
  const [catForm, setCatForm] = useState<{
    id?: string;
    name: string;
    department: 'clothing' | 'accessories';
    sort_order: number;
  }>({ name: '', department: 'clothing', sort_order: 1 });

  // Order Search/Filter & Manual AWB state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('All');
  const [awbDrafts, setAwbDrafts] = useState<Record<string, { awb: string; courier: string }>>({});
  const [dispatchingOrderId, setDispatchingOrderId] = useState<string | null>(null);

  // Coupon Form State
  const [couponForm, setCouponForm] = useState({
    code: '',
    discount_type: 'percent' as 'percent' | 'fixed',
    discount_value: 15,
    min_order_amount: 3000,
    expires_at: '2027-12-31',
    description: '',
  });

  // Banner Editor State
  const [bannerForm, setBannerForm] = useState<Partial<Banner>>({
    slot: 'hero',
    badge: '',
    title: '',
    subtitle: '',
    cta_text: 'Explore Collection',
    cta_link: '/shop',
    image_url: '',
    is_active: true,
    sort_order: 1,
  });

  // Change Owner Password State
  const [newOwnerPwd, setNewOwnerPwd] = useState('');
  const [confirmOwnerPwd, setConfirmOwnerPwd] = useState('');
  const [pwdError, setPwdError] = useState('');

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (lockUntil > now) {
      const secs = Math.ceil((lockUntil - now) / 1000);
      setAuthError(`Rate limit active due to failed attempts. Retry in ${secs}s.`);
      return;
    }

    setAuthError('');
    setSigningIn(true);
    try {
      const res = await signIn(loginEmail, loginPassword);
      if (res.error) {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          setLockUntil(Date.now() + 60_000);
          setAuthError('5 failed sign-in attempts. Locked for 60 seconds.');
        } else {
          setAuthError(res.error);
        }
      } else {
        setFailedAttempts(0);
        setLoginPassword('');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => !['Payment Pending', 'Cancelled', 'Returned'].includes(o.status))
        .reduce((acc, o) => acc + o.total_amount, 0),
    [orders]
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => ['Payment Pending', 'Order Confirmed', 'Processing', 'Packed'].includes(o.status)).length,
    [orders]
  );

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.total_stock > 0 && p.total_stock <= 5),
    [products]
  );
  const outOfStockProducts = useMemo(
    () => products.filter((p) => p.total_stock === 0),
    [products]
  );

  // Loading state
  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20">
        <div className="h-64 rounded-3xl bg-[#121216] border border-white/10 animate-pulse" />
      </div>
    );
  }

  // Gate 1: Not signed in
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="relative p-8 rounded-3xl bg-[#121216] border border-[#C5A059]/40 shadow-2xl">
          <button
            type="button"
            onClick={handleCloseGate}
            aria-label="Close Owner Sign In"
            className="absolute top-5 right-5 p-2 rounded-xl text-neutral-400 hover:text-[#F8F6F2] hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 rounded-2xl bg-[#C5A059]/15 border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059] mb-5">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#F8F6F2] mb-2">
            Owner Atelier Console
          </h1>
          <p className="text-xs text-neutral-400 leading-relaxed mb-6">
            Server-verified administrative access via Supabase Auth & PostgreSQL RLS. Customers cannot access this
            portal.
          </p>

          <form onSubmit={handleOwnerLogin} className="space-y-4 text-xs">
            <div>
              <label className="text-neutral-400 block mb-1.5">Owner Email</label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="owner@scissors.closet"
                className="w-full bg-[#0B0B0D] border border-white/15 focus:border-[#C5A059] rounded-xl px-4 py-3 text-[#F8F6F2] outline-none"
              />
            </div>
            <div>
              <label className="text-neutral-400 block mb-1.5">Owner Password</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-[#0B0B0D] border border-white/15 focus:border-[#C5A059] rounded-xl px-4 py-3 text-[#F8F6F2] outline-none"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full py-3.5 bg-[#C5A059] hover:bg-[#d6b26b] disabled:opacity-50 text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl transition-colors"
            >
              {signingIn ? 'Verifying...' : 'Sign In to Owner Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Gate 2: Signed in as customer, NOT owner (server-verified user_roles)
  if (!isOwner) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="relative p-8 rounded-3xl bg-[#121216] border border-red-500/40 text-center space-y-4">
          <button
            type="button"
            onClick={handleCloseGate}
            aria-label="Close"
            className="absolute top-5 right-5 p-2 rounded-xl text-neutral-400 hover:text-[#F8F6F2] hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 rounded-2xl bg-red-950/70 border border-red-500/40 flex items-center justify-center text-red-400 mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="font-serif text-3xl text-[#F8F6F2]">Owner Authorization Required</h1>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Signed in as <strong className="text-[#F8F6F2]">{user.email}</strong>, which has{' '}
            <code className="px-1.5 py-0.5 rounded bg-white/10">customer</code> privileges. Administrative functions
            are enforced by PostgreSQL Row Level Security and restricted exclusively to the store owner.
          </p>
          <button
            onClick={() => void signOut()}
            className="px-6 py-3 bg-white/10 hover:bg-white/20 text-xs font-semibold uppercase tracking-widest rounded-xl"
          >
            Sign Out & Switch Account
          </button>
        </div>
      </div>
    );
  }

  const openNewProductModal = () => {
    setEditingProd({
      id: '',
      category_id: categories[0]?.id || null,
      category_name: categories[0]?.name || 'Shirts',
      name: '',
      slug: '',
      department: 'clothing',
      sub_tag: '',
      description: '',
      original_price: 5999,
      discounted_price: 4499,
      discount_percentage: 25,
      specs: { Fabric: '100% Cotton', Fit: 'Tailored Fit' },
      is_featured: false,
      is_new_arrival: true,
      is_trending: false,
      is_bestseller: false,
      is_published: true,
      avg_rating: 5.0,
      review_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      images: [],
      variants: [],
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Obsidian Black'],
      total_stock: 12,
    });
    setImageUrlInput('');
    setProductModalOpen(true);
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || !editingProd) return;
    setUploadingImg(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadProductImage(file);
        if (url) uploadedUrls.push(url);
      }
      if (uploadedUrls.length > 0) {
        setEditingProd({
          ...editingProd,
          images: [
            ...editingProd.images,
            ...uploadedUrls.map((u, idx) => ({
              id: `temp-${Date.now()}-${idx}`,
              product_id: editingProd.id,
              image_url: u,
              storage_path: null,
              alt_text: editingProd.name,
              sort_order: editingProd.images.length + idx,
              is_primary: editingProd.images.length === 0 && idx === 0,
            })),
          ],
        });
        notify(`Uploaded ${uploadedUrls.length} image(s) to Supabase Storage.`);
      }
    } finally {
      setUploadingImg(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Admin Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-8 border-b border-white/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold">
            Verified Owner Session • {user.email}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mt-1">
            scissors.closet Command Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            { id: 'products', label: `Products (${products.length})`, icon: Layers },
            { id: 'categories', label: `Categories (${categories.length})`, icon: FolderKanban },
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
            { id: 'promotions', label: 'Banners & Coupons', icon: Tag },
            { id: 'reviews', label: 'Reviews & Inbox', icon: MessageSquare },
            { id: 'security', label: 'Security', icon: Lock },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                  activeTab === t.id
                    ? 'bg-[#C5A059] text-[#0B0B0D] border-[#C5A059] font-semibold'
                    : 'bg-[#141418] text-neutral-300 border-white/10 hover:border-white/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
          <button
            onClick={() => void signOut()}
            className="px-3.5 py-2 rounded-xl bg-red-950/50 border border-red-500/30 text-red-200 text-xs flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Lock
          </button>
        </div>
      </div>

      {/* 1. OVERVIEW & ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="mt-8 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-6 rounded-2xl bg-[#121216] border border-white/10">
              <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
                <span>Verified Revenue</span>
                <DollarSign className="w-4 h-4 text-[#C5A059]" />
              </div>
              <p className="text-2xl font-bold text-[#F8F6F2]">{formatINR(totalRevenue)}</p>
              <span className="text-[11px] text-emerald-400 mt-1 block">Prepaid Online Orders</span>
            </div>

            <div className="p-6 rounded-2xl bg-[#121216] border border-white/10">
              <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
                <span>Orders & Pending</span>
                <Box className="w-4 h-4 text-[#C5A059]" />
              </div>
              <p className="text-2xl font-bold text-[#F8F6F2]">{orders.length} Total</p>
              <span className="text-[11px] text-amber-400 mt-1 block">
                {pendingOrdersCount} awaiting dispatch/delivery
              </span>
            </div>

            <div className="p-6 rounded-2xl bg-[#121216] border border-white/10">
              <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
                <span>Customers & Catalog</span>
                <Users className="w-4 h-4 text-[#C5A059]" />
              </div>
              <p className="text-2xl font-bold text-[#F8F6F2]">{customers.length} Accounts</p>
              <span className="text-[11px] text-neutral-400 mt-1 block">
                {products.length} products ({products.filter((p) => p.is_published).length} published)
              </span>
            </div>

            <div className="p-6 rounded-2xl bg-[#121216] border border-white/10">
              <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
                <span>Stock Health</span>
                <AlertCircle className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-bold text-amber-400">{lowStockProducts.length} Low Stock</p>
              <span className="text-[11px] text-red-400 mt-1 block">
                {outOfStockProducts.length} out of stock
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Low / Out of stock table */}
            <div className="p-6 rounded-2xl bg-[#121216] border border-white/10">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059] mb-4">
                Low & Out-of-Stock Alerts
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-neutral-400 border-b border-white/10">
                    <tr>
                      <th className="pb-2.5">Piece</th>
                      <th className="pb-2.5">Category</th>
                      <th className="pb-2.5">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {[...outOfStockProducts, ...lowStockProducts].slice(0, 8).map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 font-medium text-[#F8F6F2]">{p.name}</td>
                        <td className="py-2.5 text-neutral-400">{p.category_name}</td>
                        <td className="py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              p.total_stock === 0 ? 'bg-red-950 text-red-300' : 'bg-amber-950 text-amber-300'
                            }`}
                          >
                            {p.total_stock}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Orders & Reviews */}
            <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-5">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059] mb-3">
                  Recent Orders
                </h3>
                {orders.length === 0 ? (
                  <p className="text-xs text-neutral-500">No orders recorded yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {orders.slice(0, 4).map((o) => (
                      <div key={o.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B0B0D]">
                        <div>
                          <span className="font-mono font-semibold text-[#F8F6F2]">{o.order_number}</span>
                          <span className="text-neutral-400 ml-2">{o.customer_name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[#C5A059] font-semibold">{formatINR(o.total_amount)}</span>
                          <span className="px-2 py-0.5 rounded bg-white/10 text-[10px]">{o.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059] mb-3">
                  Recent Customer Reviews
                </h3>
                <div className="space-y-2 text-xs">
                  {reviews.slice(0, 3).map((r) => (
                    <div key={r.id} className="p-2.5 rounded-xl bg-[#0B0B0D] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-[#F8F6F2] truncate">{r.title}</p>
                        <p className="text-[11px] text-neutral-400">by {r.user_name}</p>
                      </div>
                      <span className="text-[#C5A059] shrink-0 flex items-center gap-1">
                        <Star className="w-3 h-3 fill-[#C5A059]" /> {r.rating}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PRODUCT MANAGEMENT */}
      {activeTab === 'products' && (
        <div className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <h2 className="font-serif text-2xl text-[#F8F6F2]">Catalog & Storage Media Manager</h2>
            <button
              onClick={openNewProductModal}
              className="px-4 py-2.5 bg-[#C5A059] text-[#0B0B0D] font-bold text-xs uppercase tracking-widest rounded-xl flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add New Piece
            </button>
          </div>

          <div className="rounded-2xl bg-[#121216] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B0B0D] text-neutral-400 border-b border-white/10">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        {p.images[0]?.image_url && (
                          <img
                            src={p.images[0].image_url}
                            alt={p.name}
                            className="w-10 h-12 object-cover rounded shrink-0"
                          />
                        )}
                        <div>
                          <p className="font-semibold text-[#F8F6F2]">{p.name}</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {p.is_featured && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-950 text-blue-300">
                                Featured
                              </span>
                            )}
                            {p.is_bestseller && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#C5A059]/20 text-[#C5A059]">
                                Bestseller
                              </span>
                            )}
                            {p.is_new_arrival && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-neutral-300">
                                New
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-neutral-300">{p.category_name}</td>
                    <td className="p-4">
                      <span className="font-semibold text-[#F8F6F2]">{formatINR(p.discounted_price)}</span>
                      {p.original_price > p.discounted_price && (
                        <span className="block text-[11px] text-neutral-500 line-through">
                          {formatINR(p.original_price)}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`font-semibold ${
                          p.total_stock === 0
                            ? 'text-red-400'
                            : p.total_stock <= 5
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {p.total_stock}
                      </span>
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => void upsertProduct({ ...p, is_published: !p.is_published })}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 ${
                          p.is_published
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                            : 'bg-neutral-800 text-neutral-400'
                        }`}
                      >
                        {p.is_published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        {p.is_published ? 'Published' : 'Hidden'}
                      </button>
                    </td>
                    <td className="p-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setEditingProd(p);
                          setImageUrlInput('');
                          setProductModalOpen(true);
                        }}
                        className="p-2 rounded-lg bg-white/5 hover:bg-[#C5A059] hover:text-[#0B0B0D] transition-colors"
                        title="Edit product"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void deleteProduct(p.id)}
                        className="p-2 rounded-lg bg-red-950/50 hover:bg-red-600 text-red-300 hover:text-white transition-colors"
                        title="Delete product"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. CATEGORY MANAGEMENT */}
      {activeTab === 'categories' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await upsertCategory(catForm);
              setCatForm({ name: '', department: 'clothing', sort_order: categories.length + 1 });
            }}
            className="lg:col-span-4 p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-4 text-xs h-fit"
          >
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059]">
              {catForm.id ? 'Edit Category' : 'Add Category / Subcategory'}
            </h3>
            <input
              required
              placeholder="Category Name (e.g. Blazers)"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
            />
            <select
              value={catForm.department}
              onChange={(e) =>
                setCatForm({ ...catForm, department: e.target.value as 'clothing' | 'accessories' })
              }
              className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
            >
              <option value="clothing">Men’s Clothing</option>
              <option value="accessories">Men’s Accessories</option>
            </select>
            <div>
              <label className="text-neutral-400 block mb-1">Display Order</label>
              <input
                type="number"
                value={catForm.sort_order}
                onChange={(e) => setCatForm({ ...catForm, sort_order: Number(e.target.value) })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-3 bg-[#C5A059] text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl"
              >
                {catForm.id ? 'Update Category' : 'Save Category'}
              </button>
              {catForm.id && (
                <button
                  type="button"
                  onClick={() => setCatForm({ name: '', department: 'clothing', sort_order: categories.length + 1 })}
                  className="px-4 py-3 bg-white/10 rounded-xl"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 rounded-2xl bg-[#121216] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B0B0D] text-neutral-400 border-b border-white/10">
                <tr>
                  <th className="p-4">Order</th>
                  <th className="p-4">Name</th>
                  <th className="p-4">Department</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {categories.map((c: Category) => (
                  <tr key={c.id}>
                    <td className="p-4 text-neutral-400">{c.sort_order}</td>
                    <td className="p-4 font-semibold text-[#F8F6F2]">{c.name}</td>
                    <td className="p-4 capitalize text-[#C5A059]">{c.department}</td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() =>
                          setCatForm({
                            id: c.id,
                            name: c.name,
                            department: c.department,
                            sort_order: c.sort_order,
                          })
                        }
                        className="p-2 rounded-lg bg-white/5 hover:bg-[#C5A059] hover:text-[#0B0B0D]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void deleteCategory(c.id)}
                        className="p-2 rounded-lg bg-red-950/50 text-red-300 hover:bg-red-600 hover:text-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. ORDER & SHIPMENT FULFILMENT */}
      {activeTab === 'orders' && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search Order #, Customer Name, Email, or AWB..."
              className="bg-[#121216] border border-white/15 rounded-xl px-4 py-2.5 text-xs text-[#F8F6F2] w-full sm:w-80 outline-none focus:border-[#C5A059]"
            />
            <select
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value)}
              className="bg-[#121216] border border-white/15 rounded-xl px-4 py-2.5 text-xs text-[#F8F6F2]"
            >
              <option value="All">All Order Statuses</option>
              {ALL_ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {orders.length === 0 ? (
            <div className="p-12 rounded-2xl bg-[#121216] border border-white/10 text-center text-xs text-neutral-400">
              No orders in the database yet.
            </div>
          ) : (
            <div className="space-y-4">
              {orders
                .filter((o) => orderFilter === 'All' || o.status === orderFilter)
                .filter((o) => {
                  if (!orderSearch.trim()) return true;
                  const q = orderSearch.toLowerCase();
                  return (
                    o.order_number.toLowerCase().includes(q) ||
                    o.customer_name.toLowerCase().includes(q) ||
                    o.customer_email.toLowerCase().includes(q) ||
                    (o.shipment?.awb_number || '').toLowerCase().includes(q)
                  );
                })
                .map((ord) => {
                  const draft = awbDrafts[ord.id] || {
                    awb: ord.shipment?.awb_number || '',
                    courier: ord.shipment?.courier_name || '',
                  };
                  return (
                    <div
                      key={ord.id}
                      className="p-5 sm:p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-4 text-xs"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono font-bold text-sm text-[#F8F6F2]">{ord.order_number}</span>
                            <span className="px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-500/30">
                              Payment: {ord.payment?.status || 'pending'}
                            </span>
                            {ord.payment?.transaction_id && (
                              <span className="font-mono text-neutral-400">Txn: {ord.payment.transaction_id}</span>
                            )}
                          </div>
                          <p className="text-neutral-300">
                            <strong>{ord.customer_name}</strong> • {ord.customer_email} • {ord.customer_phone}
                          </p>
                          <p className="text-neutral-400">
                            Ship to: {ord.shipping_address?.line1}, {ord.shipping_address?.city},{' '}
                            {ord.shipping_address?.state} - {ord.shipping_address?.pincode}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-base font-bold text-[#C5A059]">{formatINR(ord.total_amount)}</span>
                          <select
                            value={ord.status}
                            onChange={(e) =>
                              void updateOrderStatus(ord.id, e.target.value as OrderStatus, draft.awb, draft.courier)
                            }
                            className="bg-[#0B0B0D] border border-[#C5A059]/50 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2]"
                          >
                            {ALL_ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Shipment & Shiprocket Integration Controls */}
                      <div className="pt-4 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            placeholder="Courier Name (e.g. BlueDart)"
                            value={draft.courier}
                            onChange={(e) =>
                              setAwbDrafts({ ...awbDrafts, [ord.id]: { ...draft, courier: e.target.value } })
                            }
                            className="bg-[#0B0B0D] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-[#F8F6F2]"
                          />
                          <input
                            placeholder="Official AWB / Tracking #"
                            value={draft.awb}
                            onChange={(e) =>
                              setAwbDrafts({ ...awbDrafts, [ord.id]: { ...draft, awb: e.target.value } })
                            }
                            className="bg-[#0B0B0D] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-[#F8F6F2] font-mono"
                          />
                          <button
                            onClick={() => void updateOrderStatus(ord.id, ord.status, draft.awb, draft.courier)}
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#C5A059] hover:text-[#0B0B0D] font-semibold"
                          >
                            Save AWB
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            disabled={dispatchingOrderId === ord.id}
                            onClick={async () => {
                              setDispatchingOrderId(ord.id);
                              const res = await triggerShiprocketDispatch(ord.id, 'create');
                              if (res.error) notify(res.error, 'error');
                              setDispatchingOrderId(null);
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-[#C5A059]/20 border border-[#C5A059]/40 text-[#C5A059] hover:bg-[#C5A059] hover:text-[#0B0B0D] font-semibold flex items-center gap-1.5"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            {dispatchingOrderId === ord.id ? 'Dispatching...' : 'Shiprocket Create'}
                          </button>

                          {ord.shipment?.awb_number && (
                            <button
                              disabled={dispatchingOrderId === ord.id}
                              onClick={async () => {
                                setDispatchingOrderId(ord.id);
                                const res = await triggerShiprocketDispatch(ord.id, 'sync_tracking');
                                if (res.error) notify(res.error, 'error');
                                setDispatchingOrderId(null);
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-white/5 border border-white/15 hover:border-[#C5A059] flex items-center gap-1.5"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Sync Tracking
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* 5. CUSTOMERS (NO PASSWORD OR AUTH SECRETS) */}
      {activeTab === 'customers' && (
        <div className="mt-8 rounded-2xl bg-[#121216] border border-white/10 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B0B0D] text-neutral-400 border-b border-white/10">
              <tr>
                <th className="p-4">Customer</th>
                <th className="p-4">Email</th>
                <th className="p-4">Phone</th>
                <th className="p-4">Orders</th>
                <th className="p-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {customers.map((c) => {
                const custOrders = orders.filter((o) => o.user_id === c.id);
                return (
                  <tr key={c.id}>
                    <td className="p-4 font-semibold text-[#F8F6F2]">{c.full_name || 'Patron'}</td>
                    <td className="p-4 text-neutral-300">{c.email}</td>
                    <td className="p-4 text-neutral-400">{c.phone || '—'}</td>
                    <td className="p-4 text-[#C5A059] font-semibold">{custOrders.length} orders</td>
                    <td className="p-4 text-neutral-500">{new Date(c.created_at).toLocaleDateString('en-IN')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. BANNERS & COUPONS */}
      {activeTab === 'promotions' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Banners Manager */}
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-5 text-xs">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059]">
              Homepage Banners & Campaigns
            </h3>

            <div className="space-y-2.5">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={b.image_url} alt={b.title} className="w-12 h-10 object-cover rounded shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider text-[#C5A059]">{b.slot}</span>
                      <p className="font-semibold text-[#F8F6F2] truncate">{b.title}</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => setBannerForm(b)}
                      className="p-1.5 rounded bg-white/5 hover:bg-[#C5A059] hover:text-[#0B0B0D]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => void deleteBanner(b.id)}
                      className="p-1.5 rounded bg-red-950/60 text-red-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!bannerForm.title || !bannerForm.image_url) return;
                await upsertBanner({
                  id: bannerForm.id,
                  slot: bannerForm.slot || 'hero',
                  badge: bannerForm.badge || '',
                  title: bannerForm.title,
                  subtitle: bannerForm.subtitle || '',
                  cta_text: bannerForm.cta_text || 'Explore',
                  cta_link: bannerForm.cta_link || '/shop',
                  image_url: bannerForm.image_url,
                  is_active: bannerForm.is_active ?? true,
                  sort_order: bannerForm.sort_order ?? 1,
                });
                setBannerForm({
                  slot: 'hero',
                  badge: '',
                  title: '',
                  subtitle: '',
                  cta_text: 'Explore Collection',
                  cta_link: '/shop',
                  image_url: '',
                  is_active: true,
                  sort_order: 1,
                });
              }}
              className="space-y-3 pt-4 border-t border-white/10"
            >
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={bannerForm.slot || 'hero'}
                  onChange={(e) => setBannerForm({ ...bannerForm, slot: e.target.value })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
                >
                  <option value="hero">Main Hero Banner</option>
                  <option value="seasonal">Seasonal Collection</option>
                  <option value="accessories_spotlight">Accessories Spotlight</option>
                </select>
                <input
                  placeholder="Badge (e.g. WINTER '26)"
                  value={bannerForm.badge || ''}
                  onChange={(e) => setBannerForm({ ...bannerForm, badge: e.target.value })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
                />
              </div>
              <input
                required
                placeholder="Banner Headline"
                value={bannerForm.title || ''}
                onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
              />
              <textarea
                rows={2}
                placeholder="Subtitle"
                value={bannerForm.subtitle || ''}
                onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
              />
              <input
                required
                placeholder="Banner Image URL (or upload below)"
                value={bannerForm.image_url || ''}
                onChange={(e) => setBannerForm({ ...bannerForm, image_url: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
              />
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/15 cursor-pointer hover:border-[#C5A059]">
                <ImagePlus className="w-4 h-4 text-[#C5A059]" />
                <span>Upload Banner Photo to Storage</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const url = await uploadProductImage(f);
                      if (url) setBannerForm({ ...bannerForm, image_url: url });
                    }
                  }}
                />
              </label>
              <button
                type="submit"
                className="w-full py-3 bg-[#C5A059] text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl"
              >
                {bannerForm.id ? 'Update Banner' : 'Publish Banner'}
              </button>
            </form>
          </div>

          {/* Coupons Manager */}
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-5 text-xs">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059]">
              Discount Coupons
            </h3>

            <div className="space-y-2.5">
              {coupons.map((cp) => (
                <div
                  key={cp.id}
                  className="p-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="font-mono font-bold text-[#C5A059]">{cp.code}</span>
                    <p className="text-neutral-400 mt-0.5">
                      {cp.discount_type === 'percent' ? `${cp.discount_value}% off` : formatINR(cp.discount_value)} • Min{' '}
                      {formatINR(cp.min_order_amount)} • Expires {cp.expires_at.split('T')[0]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => void toggleCoupon(cp.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                        cp.is_active ? 'bg-emerald-950 text-emerald-300' : 'bg-neutral-800 text-neutral-400'
                      }`}
                    >
                      {cp.is_active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      onClick={() => void deleteCoupon(cp.id)}
                      className="p-1.5 rounded bg-red-950/60 text-red-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await createCoupon({
                  code: couponForm.code.toUpperCase(),
                  discount_type: couponForm.discount_type,
                  discount_value: couponForm.discount_value,
                  min_order_amount: couponForm.min_order_amount,
                  max_discount_amount: null,
                  expires_at: new Date(`${couponForm.expires_at}T23:59:59Z`).toISOString(),
                  is_active: true,
                  description: couponForm.description || null,
                });
                setCouponForm({ ...couponForm, code: '', description: '' });
              }}
              className="space-y-3 pt-4 border-t border-white/10"
            >
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Code (e.g. WINTER20)"
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 uppercase text-[#F8F6F2]"
                />
                <select
                  value={couponForm.discount_type}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, discount_type: e.target.value as 'percent' | 'fixed' })
                  }
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (₹)</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  required
                  placeholder="Value"
                  value={couponForm.discount_value}
                  onChange={(e) => setCouponForm({ ...couponForm, discount_value: Number(e.target.value) })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
                />
                <input
                  type="number"
                  required
                  placeholder="Min Order"
                  value={couponForm.min_order_amount}
                  onChange={(e) => setCouponForm({ ...couponForm, min_order_amount: Number(e.target.value) })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
                />
                <input
                  type="date"
                  required
                  value={couponForm.expires_at}
                  onChange={(e) => setCouponForm({ ...couponForm, expires_at: e.target.value })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-[#C5A059] text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl"
              >
                Create Coupon
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 7. REVIEW MODERATION & CONCIERGE MESSAGES */}
      {activeTab === 'reviews' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8 text-xs">
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059]">
              Review Moderation ({reviews.length})
            </h3>
            {reviews.map((rev) => (
              <div key={rev.id} className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F8F6F2]">
                    {rev.user_name} • {rev.rating}★
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => void moderateReview(rev.id, !rev.is_approved)}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                        rev.is_approved ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'
                      }`}
                    >
                      {rev.is_approved ? 'Approved' : 'Hidden'}
                    </button>
                    <button onClick={() => void deleteReview(rev.id)} className="text-red-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="font-medium text-neutral-200">{rev.title}</p>
                <p className="text-neutral-400">{rev.comment}</p>
              </div>
            ))}
          </div>

          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059] flex items-center gap-2">
              <Mail className="w-4 h-4" /> Concierge Inbox ({contactMessages.length})
            </h3>
            {contactMessages.length === 0 ? (
              <p className="text-neutral-500">No customer inquiries yet.</p>
            ) : (
              contactMessages.map((msg) => (
                <div key={msg.id} className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F8F6F2]">
                      {msg.name} ({msg.email})
                    </span>
                    <select
                      value={msg.status}
                      onChange={(e) =>
                        void updateContactMessageStatus(
                          msg.id,
                          e.target.value as 'new' | 'in_progress' | 'resolved'
                        )
                      }
                      className="bg-[#121216] border border-white/15 rounded px-2 py-1 text-[11px]"
                    >
                      <option value="new">New</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                  {msg.subject && <p className="text-[#C5A059] font-medium">{msg.subject}</p>}
                  <p className="text-neutral-300">{msg.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 8. OWNER SECURITY & PASSWORD CHANGE */}
      {activeTab === 'security' && (
        <div className="mt-8 max-w-lg">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPwdError('');
              const err = validateStrongPassword(newOwnerPwd);
              if (err) {
                setPwdError(err);
                return;
              }
              if (newOwnerPwd !== confirmOwnerPwd) {
                setPwdError('Passwords do not match.');
                return;
              }
              const res = await updatePassword(newOwnerPwd);
              if (res.error) setPwdError(res.error);
              else {
                setNewOwnerPwd('');
                setConfirmOwnerPwd('');
              }
            }}
            className="p-6 sm:p-8 rounded-3xl bg-[#121216] border border-[#C5A059]/40 space-y-4 text-xs"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-[#C5A059]/15 border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-2xl text-[#F8F6F2]">Change Owner Password</h3>
                <p className="text-neutral-400">
                  Update your initial setup password to a private passkey stored securely in Supabase Auth.
                </p>
              </div>
            </div>

            <div>
              <label className="text-neutral-400 block mb-1">New Strong Password</label>
              <input
                type="password"
                required
                value={newOwnerPwd}
                onChange={(e) => setNewOwnerPwd(e.target.value)}
                placeholder="Min 10 chars (Upper, lower, digit, symbol)"
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-4 py-3 text-[#F8F6F2]"
              />
            </div>

            <div>
              <label className="text-neutral-400 block mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmOwnerPwd}
                onChange={(e) => setConfirmOwnerPwd(e.target.value)}
                placeholder="Re-enter strong password"
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-4 py-3 text-[#F8F6F2]"
              />
            </div>

            {pwdError && (
              <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pwdError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 bg-[#C5A059] text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" /> Update Owner Password
            </button>
          </form>
        </div>
      )}

      {/* PRODUCT EDITOR MODAL */}
      {productModalOpen && editingProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setProductModalOpen(false)} className="fixed inset-0 bg-black/80" />
          <div className="relative z-10 w-full max-w-2xl rounded-3xl bg-[#141418] border border-white/15 p-6 max-h-[92vh] overflow-y-auto space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold text-[#F8F6F2]">
                {editingProd.id ? 'Edit Product' : 'Create New Product'}
              </h3>
              <button onClick={() => setProductModalOpen(false)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-neutral-400 block mb-1">Product Title</label>
                <input
                  required
                  value={editingProd.name}
                  onChange={(e) => setEditingProd({ ...editingProd, name: e.target.value })}
                  className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-neutral-400 block mb-1">Department</label>
                  <select
                    value={editingProd.department}
                    onChange={(e) =>
                      setEditingProd({
                        ...editingProd,
                        department: e.target.value as 'clothing' | 'accessories',
                      })
                    }
                    className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                  >
                    <option value="clothing">Men’s Clothing</option>
                    <option value="accessories">Men’s Accessories</option>
                  </select>
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Category</label>
                  <select
                    value={editingProd.category_name}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.name === e.target.value);
                      setEditingProd({
                        ...editingProd,
                        category_name: e.target.value,
                        category_id: cat?.id || null,
                      });
                    }}
                    className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} ({c.department})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-neutral-400 block mb-1">Original Price (₹)</label>
                  <input
                    type="number"
                    value={editingProd.original_price}
                    onChange={(e) =>
                      setEditingProd({ ...editingProd, original_price: Number(e.target.value) })
                    }
                    className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Sale Price (₹)</label>
                  <input
                    type="number"
                    value={editingProd.discounted_price}
                    onChange={(e) =>
                      setEditingProd({ ...editingProd, discounted_price: Number(e.target.value) })
                    }
                    className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Total Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={editingProd.total_stock}
                    onChange={(e) =>
                      setEditingProd({ ...editingProd, total_stock: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                  />
                </div>
              </div>

              {/* Sizes */}
              <div>
                <label className="text-neutral-400 block mb-1.5">Available Sizes</label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_SIZES.map((sz) => {
                    const active = editingProd.sizes.includes(sz);
                    return (
                      <button
                        type="button"
                        key={sz}
                        onClick={() =>
                          setEditingProd({
                            ...editingProd,
                            sizes: active
                              ? editingProd.sizes.filter((s) => s !== sz)
                              : [...editingProd.sizes, sz],
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg border ${
                          active
                            ? 'bg-[#C5A059] text-[#0B0B0D] border-[#C5A059] font-bold'
                            : 'bg-[#0B0B0D] text-neutral-300 border-white/15'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Colors */}
              <div>
                <label className="text-neutral-400 block mb-1.5">Available Colors</label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(COLOR_MAP).map((col) => {
                    const active = editingProd.colors.includes(col);
                    return (
                      <button
                        type="button"
                        key={col}
                        onClick={() =>
                          setEditingProd({
                            ...editingProd,
                            colors: active
                              ? editingProd.colors.filter((c) => c !== col)
                              : [...editingProd.colors, col],
                          })
                        }
                        className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 ${
                          active
                            ? 'border-[#C5A059] bg-[#C5A059]/15 text-[#F8F6F2]'
                            : 'border-white/15 bg-[#0B0B0D] text-neutral-400'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: COLOR_MAP[col] }}
                          className="w-3 h-3 rounded-full border border-white/25"
                        />
                        {col}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Image Upload + URL Manager */}
              <div>
                <label className="text-neutral-400 block mb-1.5">Product Photos (Supabase Storage or URLs)</label>
                <div className="flex flex-wrap gap-2.5 mb-2">
                  {editingProd.images.map((img, i) => (
                    <div key={img.id || i} className="relative w-16 h-20 rounded-lg overflow-hidden border border-white/20">
                      <img src={img.image_url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProd({
                            ...editingProd,
                            images: editingProd.images.filter((_, idx) => idx !== i),
                          })
                        }
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <label className="w-16 h-20 rounded-lg border-2 border-dashed border-white/20 hover:border-[#C5A059] flex flex-col items-center justify-center cursor-pointer text-neutral-400 hover:text-[#C5A059]">
                    <ImagePlus className="w-5 h-5" />
                    <span className="text-[10px] mt-1">{uploadingImg ? '...' : 'Upload'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUploadFiles(e.target.files)}
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste image URL and click Add..."
                    className="flex-1 bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2 text-[#F8F6F2]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!imageUrlInput.trim()) return;
                      setEditingProd({
                        ...editingProd,
                        images: [
                          ...editingProd.images,
                          {
                            id: `url-${Date.now()}`,
                            product_id: editingProd.id,
                            image_url: imageUrlInput.trim(),
                            storage_path: null,
                            alt_text: editingProd.name,
                            sort_order: editingProd.images.length,
                            is_primary: editingProd.images.length === 0,
                          },
                        ],
                      });
                      setImageUrlInput('');
                    }}
                    className="px-4 py-2 bg-white/10 hover:bg-[#C5A059] hover:text-[#0B0B0D] rounded-xl font-semibold"
                  >
                    Add URL
                  </button>
                </div>
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editingProd.description}
                  onChange={(e) => setEditingProd({ ...editingProd, description: e.target.value })}
                  className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-2">
                {[
                  { key: 'is_published', label: 'Published' },
                  { key: 'is_featured', label: 'Featured' },
                  { key: 'is_new_arrival', label: 'New Arrival' },
                  { key: 'is_trending', label: 'Trending' },
                  { key: 'is_bestseller', label: 'Bestseller' },
                ].map((flag) => (
                  <label key={flag.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProd[flag.key as keyof ProductWithDetails])}
                      onChange={(e) =>
                        setEditingProd({ ...editingProd, [flag.key]: e.target.checked })
                      }
                      className="accent-[#C5A059]"
                    />
                    {flag.label}
                  </label>
                ))}
              </div>
            </div>

            <button
              disabled={savingProd || !editingProd.name.trim()}
              onClick={async () => {
                setSavingProd(true);
                const ok = await upsertProduct(editingProd);
                setSavingProd(false);
                if (ok) {
                  setProductModalOpen(false);
                  setEditingProd(null);
                }
              }}
              className="w-full py-3.5 bg-[#C5A059] disabled:opacity-50 text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl"
            >
              {savingProd ? 'Saving to Database...' : 'Save & Publish to Storefront'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
