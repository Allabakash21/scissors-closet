import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Check,
  ExternalLink,
  Heart,
  Info,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Package,
  Plus,
  Star,
  Trash2,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/useStore';
import { formatINR } from '../data/seedCatalog';
import { ProductCard } from '../components/ProductCard';
import type { OrderWithDetails } from '../types/database';

export const AccountPage: React.FC = () => {
  const {
    user,
    profile,
    authLoading,
    signIn,
    signUp,
    signOut,
    sendPasswordReset,
    updatePassword,
    updateProfile,
    orders,
    addresses,
    addAddress,
    deleteAddress,
    setDefaultAddress,
    wishlist,
    products,
    reviews,
    deleteReview,
    notify,
  } = useStore();

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const redirectPath = searchParams.get('redirect');

  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authError, setAuthError] = useState(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    return searchParams.get('error_description') || hashParams.get('error_description') || '';
  });
  const [authMessage, setAuthMessage] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [activeTab, setActiveTab] = useState<'orders' | 'profile' | 'addresses' | 'wishlist' | 'reviews'>(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    return hashParams.get('type') === 'recovery' || searchParams.get('type') === 'recovery' ? 'profile' : 'orders';
  });
  const [selectedOrder, setSelectedOrder] = useState<OrderWithDetails | null>(null);

  const handleCloseAuth = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  // Profile & password change (derived fallback avoids effect setState cascades)
  const [profName, setProfName] = useState<string | null>(null);
  const [profPhone, setProfPhone] = useState<string | null>(null);
  const [newPwd, setNewPwd] = useState('');

  // New Address Modal
  const [newAddrModal, setNewAddrModal] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    full_name: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
    is_default: false,
  });

  const displayProfName = profName ?? profile?.full_name ?? '';
  const displayProfPhone = profPhone ?? profile?.phone ?? '';

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    setSubmittingAuth(true);
    try {
      if (authMode === 'login') {
        const res = await signIn(email, password);
        if (res.error) setAuthError(res.error);
        else if (redirectPath) navigate(redirectPath);
      } else if (authMode === 'signup') {
        if (password.length < 8) {
          setAuthError('Password must be at least 8 characters long.');
          return;
        }
        const res = await signUp(email, password, fullName);
        if (res.error) setAuthError(res.error);
        else {
          setAuthMessage('Account created! Please verify your email via the link sent to your inbox before signing in.');
          setAuthMode('login');
        }
      } else {
        const res = await sendPasswordReset(email);
        if (res.error) setAuthError(res.error);
        else setAuthMessage('Password reset instructions have been sent to your email.');
      }
    } finally {
      setSubmittingAuth(false);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20">
        <div className="h-64 rounded-3xl bg-[#121216] border border-white/10 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="relative p-7 sm:p-8 rounded-3xl bg-[#121216] border border-[#C5A059]/40 shadow-2xl">
          <button
            type="button"
            onClick={handleCloseAuth}
            aria-label="Close Sign In"
            className="absolute top-5 right-5 p-2 rounded-xl text-neutral-400 hover:text-[#F8F6F2] hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-11 h-11 rounded-2xl bg-[#C5A059]/15 border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059] mb-5">
            <UserIcon className="w-5 h-5" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#F8F6F2] mb-2">
            {authMode === 'login'
              ? 'Patron Sign In'
              : authMode === 'signup'
              ? 'Create Atelier Account'
              : 'Reset Password'}
          </h1>
          <p className="text-xs text-neutral-400 mb-6 leading-relaxed">
            {authMode === 'login'
              ? 'Access your saved bag, wishlist, verified reviews, and live courier tracking.'
              : authMode === 'signup'
              ? 'Join scissors.closet for preserved shopping bags, express checkout, and order tracking.'
              : 'Enter your registered email to receive a secure password reset link.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="space-y-4 text-xs">
            {authMode === 'signup' && (
              <div>
                <label className="text-neutral-400 block mb-1.5">Full Name</label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Arjun Malhotra"
                  className="w-full bg-[#0B0B0D] border border-white/15 focus:border-[#C5A059] rounded-xl px-4 py-3 text-[#F8F6F2] outline-none"
                />
              </div>
            )}

            <div>
              <label className="text-neutral-400 block mb-1.5">Email Address</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full bg-[#0B0B0D] border border-white/15 focus:border-[#C5A059] rounded-xl px-4 py-3 text-[#F8F6F2] outline-none"
              />
            </div>

            {authMode !== 'reset' && (
              <div>
                <label className="text-neutral-400 block mb-1.5">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#0B0B0D] border border-white/15 focus:border-[#C5A059] rounded-xl px-4 py-3 text-[#F8F6F2] outline-none"
                />
              </div>
            )}

            {authError && (
              <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200">
                {authError}
              </div>
            )}
            {authMessage && (
              <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200">
                {authMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full py-3.5 bg-[#C5A059] hover:bg-[#d6b26b] disabled:opacity-50 text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl transition-colors"
            >
              {submittingAuth
                ? 'Please wait...'
                : authMode === 'login'
                ? 'Sign In'
                : authMode === 'signup'
                ? 'Create Account'
                : 'Send Reset Link'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
            {authMode === 'login' ? (
              <>
                <button onClick={() => setAuthMode('signup')} className="text-[#C5A059] hover:underline">
                  New customer? Register
                </button>
                <button onClick={() => setAuthMode('reset')} className="hover:text-white">
                  Forgot password?
                </button>
              </>
            ) : (
              <button onClick={() => setAuthMode('login')} className="text-[#C5A059] hover:underline">
                Already have an account? Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const myReviews = reviews.filter((r) => r.user_id === user.id);
  const trackingOrder = selectedOrder
    ? orders.find((o) => o.id === selectedOrder.id) || selectedOrder
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 border-b border-white/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#C5A059] font-semibold">
            {profile?.tier || 'Atelier Member'}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mt-1">
            {profile?.full_name || user.email}
          </h1>
          <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-[#C5A059]" /> {user.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'profile', label: 'Profile & Security', icon: UserIcon },
            { id: 'addresses', label: 'Addresses', icon: MapPin },
            { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: Heart },
            { id: 'reviews', label: `Reviews (${myReviews.length})`, icon: Star },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as typeof activeTab);
                  setSelectedOrder(null);
                }}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#C5A059] text-[#0B0B0D] border-[#C5A059] font-semibold'
                    : 'bg-[#141418] text-neutral-300 border-white/10 hover:border-white/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}

          <button
            onClick={() => void signOut()}
            className="px-3.5 py-2.5 rounded-xl bg-red-950/50 border border-red-500/30 text-red-200 text-xs flex items-center gap-1.5 hover:bg-red-900/60"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* TAB 1: ORDERS & REAL SHIPMENT TRACKING */}
      {activeTab === 'orders' && (
        <div className="mt-8">
          {trackingOrder ? (
            <div className="relative p-6 sm:p-8 rounded-3xl bg-[#121216] border border-white/10">
              <div className="flex items-center justify-between gap-2 mb-6">
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="text-xs text-[#C5A059] hover:underline inline-block"
                >
                  ← Back to Order History
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Close Order Details"
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-[#F8F6F2] hover:bg-white/5 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/10">
                <div>
                  <span className="text-xs uppercase tracking-widest text-neutral-400">
                    Order {trackingOrder.order_number}
                  </span>
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F8F6F2] mt-1">
                    Shipment & Courier Tracking
                  </h2>
                </div>

                <div className="flex flex-wrap gap-3 text-xs">
                  <div className="px-3.5 py-2 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <span className="text-neutral-500 block">Shipment ID</span>
                    <span className="font-mono font-semibold text-[#F8F6F2]">
                      {trackingOrder.shipment?.external_shipment_id || 'Pending Allocation'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <span className="text-neutral-500 block">AWB / Tracking No.</span>
                    <span className="font-mono font-semibold text-[#C5A059]">
                      {trackingOrder.shipment?.awb_number || 'Awaiting Courier AWB'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <span className="text-neutral-500 block">Courier Partner</span>
                    <span className="font-semibold text-[#F8F6F2]">
                      {trackingOrder.shipment?.courier_name || 'Shiprocket Partner'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Honest notice if AWB is not yet assigned */}
              {!trackingOrder.shipment?.awb_number && (
                <div className="mt-6 p-4 rounded-2xl bg-amber-950/40 border border-amber-500/30 text-xs text-amber-100 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Live AWB tracking from the courier is not yet available for this shipment. Once the courier picks
                    up your parcel, the official AWB number, estimated delivery date, and tracking link will appear
                    here automatically.
                  </span>
                </div>
              )}

              {/* Visual Progress Stepper */}
              <div className="my-8 grid grid-cols-2 sm:grid-cols-6 gap-3">
                {[
                  'Payment Successful',
                  'Order Confirmed',
                  'Packed',
                  'Shipped',
                  'Out for Delivery',
                  'Delivered',
                ].map((step, idx) => {
                  const stages = [
                    'Payment Pending',
                    'Payment Successful',
                    'Order Confirmed',
                    'Processing',
                    'Packed',
                    'Shipped',
                    'Out for Delivery',
                    'Delivered',
                  ];
                  const currentRank = stages.indexOf(trackingOrder.status);
                  const stepRank = stages.indexOf(step);
                  const isCompleted = currentRank >= stepRank && currentRank !== -1;
                  return (
                    <div
                      key={step}
                      className={`p-3 rounded-xl border text-center ${
                        isCompleted
                          ? 'bg-[#C5A059]/15 border-[#C5A059] text-[#F8F6F2]'
                          : 'bg-[#0B0B0D] border-white/10 text-neutral-500'
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full mx-auto mb-2 flex items-center justify-center text-[11px] font-bold ${
                          isCompleted ? 'bg-[#C5A059] text-[#0B0B0D]' : 'bg-white/10 text-neutral-400'
                        }`}
                      >
                        {isCompleted ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </div>
                      <p className="text-[11px] font-medium leading-tight">{step}</p>
                    </div>
                  );
                })}
              </div>

              {/* Event Log + Payment/Address Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7">
                  <h4 className="text-xs font-semibold uppercase tracking-widest text-[#C5A059] mb-4">
                    Shipment Event History
                  </h4>
                  {trackingOrder.shipment?.events && trackingOrder.shipment.events.length > 0 ? (
                    <div className="space-y-4 border-l-2 border-[#C5A059]/40 ml-2 pl-5">
                      {[...trackingOrder.shipment.events].reverse().map((ev) => (
                        <div key={ev.id} className="relative">
                          <span className="w-3 h-3 rounded-full bg-[#C5A059] absolute -left-[27px] top-1 ring-4 ring-[#121216]" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F8F6F2]">{ev.status}</span>
                            <span className="text-[11px] text-neutral-500">
                              {new Date(ev.event_time).toLocaleString('en-IN')}
                            </span>
                          </div>
                          {ev.note && <p className="text-xs text-neutral-400 mt-0.5">{ev.note}</p>}
                          {ev.location && <p className="text-[11px] text-[#C5A059] mt-0.5">{ev.location}</p>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-400">
                      Order confirmed. Courier scan events will populate once dispatched.
                    </p>
                  )}
                </div>

                <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-3 text-xs text-neutral-400">
                  <h4 className="text-xs font-semibold uppercase tracking-widest text-neutral-200">
                    Fulfilment & Payment Audit
                  </h4>
                  <p>
                    <strong className="text-[#F8F6F2]">Order Status:</strong> {trackingOrder.status}
                  </p>
                  <p>
                    <strong className="text-[#F8F6F2]">Estimated Delivery:</strong>{' '}
                    {trackingOrder.shipment?.estimated_delivery || 'Provided upon courier pickup'}
                  </p>
                  <p>
                    <strong className="text-[#F8F6F2]">Payment Ref:</strong>{' '}
                    <span className="font-mono text-emerald-400">
                      {trackingOrder.payment?.transaction_id || trackingOrder.payment?.gateway_order_id || 'Pending'}
                    </span>
                  </p>
                  <p>
                    <strong className="text-[#F8F6F2]">Destination:</strong>{' '}
                    {trackingOrder.shipping_address?.line1}, {trackingOrder.shipping_address?.city} -{' '}
                    {trackingOrder.shipping_address?.pincode}
                  </p>
                  {trackingOrder.shipment?.tracking_url && (
                    <a
                      href={trackingOrder.shipment.tracking_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-[#C5A059] flex items-center justify-center gap-2"
                    >
                      Open Courier Tracking Page <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 rounded-3xl bg-[#121216] border border-white/10 text-center">
              <Package className="w-12 h-12 text-neutral-600 mx-auto mb-3" />
              <h3 className="font-serif text-2xl text-[#F8F6F2] mb-2">No Orders Placed Yet</h3>
              <p className="text-xs text-neutral-400 mb-6">
                Once you complete an online order, full tracking and payment receipts appear here.
              </p>
              <Link
                to="/shop"
                className="inline-block px-6 py-3 bg-[#C5A059] text-[#0B0B0D] font-bold text-xs uppercase tracking-widest rounded-xl"
              >
                Explore Collections
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-5 sm:p-6 rounded-2xl bg-[#121216] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-[#F8F6F2]">{ord.order_number}</span>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#C5A059]/20 text-[#C5A059] border border-[#C5A059]/40">
                        {ord.status}
                      </span>
                      <span className="px-2.5 py-1 rounded-full text-[11px] bg-emerald-950/70 text-emerald-300 border border-emerald-500/30">
                        Payment: {ord.payment?.status || 'pending'}
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        {new Date(ord.created_at).toLocaleDateString('en-IN')}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-4">
                      {ord.items.map((item) => (
                        <div key={item.id} className="flex items-center gap-3">
                          {item.image_url && (
                            <img
                              src={item.image_url}
                              alt={item.product_name}
                              className="w-12 h-14 object-cover rounded-lg border border-white/10"
                            />
                          )}
                          <div className="text-xs">
                            <p className="font-medium text-[#F8F6F2]">{item.product_name}</p>
                            <p className="text-neutral-400">
                              {item.size} • {item.color} × {item.quantity}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 pt-4 lg:pt-0 border-t lg:border-none border-white/10">
                    <div className="text-left lg:text-right">
                      <span className="text-[11px] text-neutral-400 block">Total Paid</span>
                      <span className="text-base font-bold text-[#F8F6F2]">{formatINR(ord.total_amount)}</span>
                    </div>
                    <button
                      onClick={() => setSelectedOrder(ord)}
                      className="px-5 py-3 rounded-xl bg-[#C5A059] hover:bg-[#d6b26b] text-[#0B0B0D] font-bold text-xs uppercase tracking-widest transition-colors flex items-center gap-2"
                    >
                      <Truck className="w-4 h-4" />
                      Track Order
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PROFILE & PASSWORD */}
      {activeTab === 'profile' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await updateProfile(displayProfName, displayProfPhone);
              if (res.error) notify(res.error, 'error');
            }}
            className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-4 text-xs"
          >
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059]">
              Personal Profile
            </h3>
            <div>
              <label className="text-neutral-400 block mb-1">Full Name</label>
              <input
                value={displayProfName}
                onChange={(e) => setProfName(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-4 py-2.5 text-[#F8F6F2]"
              />
            </div>
            <div>
              <label className="text-neutral-400 block mb-1">Mobile Number</label>
              <input
                value={displayProfPhone}
                onChange={(e) => setProfPhone(e.target.value)}
                placeholder="+91 98201 44512"
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-4 py-2.5 text-[#F8F6F2]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 bg-[#C5A059] text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl"
            >
              Save Profile
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (newPwd.length < 8) {
                notify('New password must be at least 8 characters.', 'error');
                return;
              }
              const res = await updatePassword(newPwd);
              if (res.error) notify(res.error, 'error');
              else setNewPwd('');
            }}
            className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-4 text-xs"
          >
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C5A059] flex items-center gap-2">
              <Lock className="w-4 h-4" /> Change Password
            </h3>
            <div>
              <label className="text-neutral-400 block mb-1">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="Enter strong new password"
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-4 py-2.5 text-[#F8F6F2]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 bg-white/10 hover:bg-[#C5A059] hover:text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl transition-colors"
            >
              Update Password
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: SAVED ADDRESSES */}
      {activeTab === 'addresses' && (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {addresses.map((addr) => (
            <div key={addr.id} className="p-6 rounded-2xl bg-[#121216] border border-white/10 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] uppercase tracking-widest px-2.5 py-1 rounded bg-[#C5A059]/20 text-[#C5A059] font-semibold">
                    {addr.label} {addr.is_default ? '• Default' : ''}
                  </span>
                  <button
                    onClick={() => deleteAddress(addr.id)}
                    className="text-neutral-500 hover:text-red-400"
                    title="Delete Address"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h4 className="text-sm font-semibold text-[#F8F6F2]">{addr.full_name}</h4>
                <p className="text-xs text-neutral-400 mt-1">{addr.line1}</p>
                <p className="text-xs text-neutral-400">
                  {addr.city}, {addr.state} - {addr.pincode}
                </p>
                <p className="text-xs text-neutral-500 mt-2">{addr.phone}</p>
              </div>
              {!addr.is_default && (
                <button
                  onClick={() => setDefaultAddress(addr.id)}
                  className="mt-4 text-left text-[11px] text-[#C5A059] hover:underline"
                >
                  Set as Default Address
                </button>
              )}
            </div>
          ))}

          <button
            onClick={() => setNewAddrModal(true)}
            className="p-6 rounded-2xl border-2 border-dashed border-white/15 hover:border-[#C5A059] flex flex-col items-center justify-center text-neutral-400 hover:text-[#C5A059] transition-colors min-h-[170px]"
          >
            <Plus className="w-6 h-6 mb-2" />
            <span className="text-xs font-semibold uppercase tracking-widest">Add Delivery Address</span>
          </button>
        </div>
      )}

      {/* TAB 4: WISHLIST */}
      {activeTab === 'wishlist' && (
        <div className="mt-8">
          {wishlist.length === 0 ? (
            <div className="p-12 rounded-3xl bg-[#121216] border border-white/10 text-center text-xs text-neutral-400">
              Your wishlist is currently empty.
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
              {products
                .filter((p) => wishlist.includes(p.id))
                .map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: MY REVIEW HISTORY */}
      {activeTab === 'reviews' && (
        <div className="mt-8 space-y-4">
          {myReviews.length === 0 ? (
            <div className="p-12 rounded-3xl bg-[#121216] border border-white/10 text-center text-xs text-neutral-400">
              You have not written any product reviews yet. Verified buyers can review purchased items on the product
              page.
            </div>
          ) : (
            myReviews.map((rev) => {
              const prod = products.find((p) => p.id === rev.product_id);
              return (
                <div
                  key={rev.id}
                  className="p-5 rounded-2xl bg-[#121216] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#C5A059]">
                        {prod?.name || 'Atelier Piece'}
                      </span>
                      <span className="flex items-center gap-0.5 text-[#C5A059]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3 h-3 fill-[#C5A059]" />
                        ))}
                      </span>
                    </div>
                    <h4 className="font-serif text-lg text-[#F8F6F2]">{rev.title}</h4>
                    <p className="text-xs text-neutral-300">{rev.comment}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {prod && (
                      <Link to={`/product/${prod.slug}`} className="text-xs text-[#C5A059] hover:underline">
                        View / Edit
                      </Link>
                    )}
                    <button
                      onClick={() => deleteReview(rev.id)}
                      className="p-2 rounded-lg bg-red-950/50 text-red-300 hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Add Address Modal */}
      {newAddrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setNewAddrModal(false)} className="fixed inset-0 bg-black/80" />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#141418] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-[#F8F6F2]">Add Delivery Address</h3>
              <button onClick={() => setNewAddrModal(false)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const saved = await addAddress(addrForm);
                if (saved) setNewAddrModal(false);
              }}
              className="space-y-3 text-xs"
            >
              <input
                required
                placeholder="Label (Home / Office)"
                value={addrForm.label}
                onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <input
                required
                placeholder="Full Name"
                value={addrForm.full_name}
                onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <input
                required
                placeholder="Mobile Phone (+91 ...)"
                value={addrForm.phone}
                onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <input
                required
                placeholder="Street Address / Building"
                value={addrForm.line1}
                onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  placeholder="City"
                  value={addrForm.city}
                  onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2.5 text-[#F8F6F2]"
                />
                <input
                  required
                  placeholder="State"
                  value={addrForm.state}
                  onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2.5 text-[#F8F6F2]"
                />
                <input
                  required
                  placeholder="Pincode"
                  value={addrForm.pincode}
                  onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                  className="bg-[#0B0B0D] border border-white/15 rounded-xl px-3 py-2.5 text-[#F8F6F2]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-[#C5A059] text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl"
              >
                Save Address
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
