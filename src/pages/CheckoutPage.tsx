import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import { useStore } from '../context/useStore';
import { formatINR } from '../data/seedCatalog';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: Record<string, unknown>) => void) => void;
    };
  }
}

export const CheckoutPage: React.FC = () => {
  const {
    user,
    profile,
    addresses,
    addAddress,
    cart,
    cartCount,
    cartSubtotal,
    appliedCoupon,
    couponDiscount,
    shippingCharge,
    finalPayable,
    applyCouponCode,
    removeCoupon,
    clearCart,
    refreshData,
    notify,
    dbNeedsMigration,
  } = useStore();

  const navigate = useNavigate();
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [newAddressModal, setNewAddressModal] = useState(false);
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
    is_default: true,
  });

  const [couponInput, setCouponInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [confirmedResult, setConfirmedResult] = useState<{
    order_id: string;
    order_number: string;
    transaction_id: string;
    total: number;
  } | null>(null);

  const razorpayKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const effectiveAddressId =
    selectedAddressId || addresses.find((a) => a.is_default)?.id || addresses[0]?.id || '';
  const selectedAddress = addresses.find((a) => a.id === effectiveAddressId);

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await addAddress(addrForm);
    if (saved) {
      setSelectedAddressId(saved.id);
      setNewAddressModal(false);
      setAddrForm({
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
    }
  };

  const handlePayOnline = async () => {
    setPaymentError(null);

    if (!isSupabaseConfigured || dbNeedsMigration) {
      setPaymentError(
        'Database migrations are not yet applied on Supabase. Please run supabase/migrations/001..004 first.'
      );
      return;
    }

    if (!user) {
      navigate('/account?redirect=/checkout');
      return;
    }

    if (cart.length === 0) {
      notify('Your shopping bag is empty.', 'error');
      return;
    }

    if (!selectedAddress) {
      setPaymentError('Please add or select a delivery address before proceeding.');
      return;
    }

    if (!razorpayKeyId || razorpayKeyId.includes('your_public_key_id')) {
      setPaymentError(
        'Razorpay Key ID (VITE_RAZORPAY_KEY_ID) is not configured yet. Add your Razorpay key and deploy the Supabase Edge Functions to process live payments.'
      );
      return;
    }

    if (!window.Razorpay) {
      setPaymentError('Razorpay Checkout script failed to load. Please check your internet connection and retry.');
      return;
    }

    setIsProcessing(true);
    try {
      // 1. Create order + Razorpay order on server (authoritative pricing & stock validation)
      const { data: orderData, error: fnErr } = await supabase.functions.invoke('create-razorpay-order', {
        body: {
          items: cart.map((item) => ({
            product_id: item.product_id,
            size: item.size,
            color: item.color,
            quantity: item.quantity,
          })),
          address: selectedAddress,
          couponCode: appliedCoupon?.code || null,
        },
      });

      if (fnErr || !orderData?.razorpay_order_id) {
        throw new Error(orderData?.error || fnErr?.message || 'Unable to initiate server payment order.');
      }

      // 2. Open Razorpay Checkout Modal (Online payments only)
      const options = {
        key: razorpayKeyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'scissors.closet',
        description: `Order ${orderData.order_number} — Prepaid Luxury Menswear`,
        order_id: orderData.razorpay_order_id,
        prefill: {
          name: selectedAddress.full_name || profile?.full_name || '',
          email: user.email || '',
          contact: selectedAddress.phone || profile?.phone || '',
        },
        theme: { color: '#C5A059' },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
            notify('Payment cancelled before completion. No charge was captured.', 'info');
          },
        },
        handler: async (response: Record<string, string>) => {
          try {
            // 3. Server-side cryptographic signature verification & atomic inventory decrement
            const { data: verifyData, error: verifyErr } = await supabase.functions.invoke(
              'verify-razorpay-payment',
              {
                body: {
                  order_id: orderData.order_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                },
              }
            );

            if (verifyErr || verifyData?.error) {
              throw new Error(verifyData?.error || verifyErr?.message || 'Payment verification failed.');
            }

            clearCart();
            await refreshData();
            setConfirmedResult({
              order_id: orderData.order_id,
              order_number: orderData.order_number,
              transaction_id: response.razorpay_payment_id,
              total: orderData.amount / 100,
            });
            notify(`Order ${orderData.order_number} confirmed!`);
          } catch (err) {
            setPaymentError((err as Error).message);
            notify((err as Error).message, 'error');
          } finally {
            setIsProcessing(false);
          }
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp: Record<string, unknown>) => {
        const errObj = resp.error as { description?: string } | undefined;
        const msg = errObj?.description || 'Online payment declined by bank or gateway.';
        setPaymentError(msg);
        notify(msg, 'error');
        setIsProcessing(false);
      });
      rzp.open();
    } catch (err) {
      const message = (err as Error).message;
      setPaymentError(message);
      notify(message, 'error');
      setIsProcessing(false);
    }
  };

  if (confirmedResult) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="p-8 sm:p-10 rounded-3xl bg-[#121216] border border-[#C5A059]/40 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mx-auto mb-6">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <span className="text-xs uppercase tracking-[0.25em] text-[#C5A059] font-semibold">
            Payment Verified & Order Confirmed
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mt-2 mb-3">
            Thank You for Your Patronage
          </h1>
          <p className="text-xs sm:text-sm text-neutral-300 mb-8">
            Order <strong className="text-[#C5A059]">{confirmedResult.order_number}</strong> has been confirmed
            after server-side payment verification.
          </p>

          <div className="p-5 rounded-2xl bg-[#0B0B0D] border border-white/10 text-left space-y-3 text-xs mb-8">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-400">Order Reference</span>
              <span className="font-mono font-semibold text-[#F8F6F2]">{confirmedResult.order_number}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-400">Verified Transaction ID</span>
              <span className="font-mono text-emerald-400 break-all">{confirmedResult.transaction_id}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-400">Amount Paid Online</span>
              <span className="font-bold text-[#F8F6F2]">{formatINR(confirmedResult.total)}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-4">
            <button
              onClick={() => navigate('/account')}
              className="px-6 py-3.5 bg-[#C5A059] text-[#0B0B0D] font-bold text-xs uppercase tracking-widest rounded-xl"
            >
              View Order & Shipment Tracking
            </button>
            <Link
              to="/shop"
              className="px-6 py-3.5 bg-white/5 border border-white/15 text-[#F8F6F2] text-xs uppercase tracking-widest rounded-xl"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F8F6F2] mb-2">
        Secure Atelier Checkout
      </h1>
      <p className="text-xs text-neutral-400 mb-8 flex items-center gap-2">
        <Lock className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
        <span>Prepaid Online Payments Only — Cash on Delivery is strictly unavailable.</span>
      </p>

      {!user && (
        <div className="mb-8 p-6 rounded-2xl bg-[#141418] border border-[#C5A059]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8F6F2]">Sign In Required for Order & Tracking</h3>
            <p className="text-xs text-neutral-400 mt-1">
              Sign in or create your customer account to save delivery addresses, preserve your bag, and track live
              shipments.
            </p>
          </div>
          <Link
            to="/account?redirect=/checkout"
            className="px-5 py-3 bg-[#C5A059] text-[#0B0B0D] font-bold text-xs uppercase tracking-widest rounded-xl text-center shrink-0"
          >
            Sign In / Register
          </Link>
        </div>
      )}

      {cart.length === 0 ? (
        <div className="p-12 rounded-3xl bg-[#121216] border border-white/10 text-center">
          <ShoppingBag className="w-12 h-12 text-neutral-600 mx-auto mb-3" />
          <h2 className="font-serif text-2xl text-[#F8F6F2] mb-2">Your Shopping Bag Is Empty</h2>
          <p className="text-xs text-neutral-400 mb-6">Add garments or accessories before checking out.</p>
          <Link
            to="/shop"
            className="inline-block px-6 py-3 bg-[#C5A059] text-[#0B0B0D] font-bold text-xs uppercase tracking-widest rounded-xl"
          >
            Explore Collections
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Address & Payment Policy */}
          <div className="lg:col-span-7 space-y-6">
            <div className="p-5 sm:p-6 rounded-2xl bg-[#121216] border border-white/10">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[#F8F6F2] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#C5A059]" /> 1. Delivery Destination
                </h3>
                {user && (
                  <button
                    onClick={() => setNewAddressModal(true)}
                    className="text-xs text-[#C5A059] hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Address
                  </button>
                )}
              </div>

              {addresses.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#0B0B0D] border border-dashed border-white/15 text-center">
                  <p className="text-xs text-neutral-400 mb-3">No saved delivery addresses yet.</p>
                  {user && (
                    <button
                      onClick={() => setNewAddressModal(true)}
                      className="px-4 py-2 bg-[#C5A059] text-[#0B0B0D] text-xs font-bold uppercase tracking-wider rounded-lg"
                    >
                      Add Delivery Address
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`p-4 rounded-xl border cursor-pointer transition-all ${
                        effectiveAddressId === addr.id
                          ? 'border-[#C5A059] bg-[#C5A059]/10'
                          : 'border-white/10 bg-[#0B0B0D] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded bg-white/10 text-[#C5A059] font-semibold">
                          {addr.label}
                        </span>
                        {effectiveAddressId === addr.id && (
                          <CheckCircle2 className="w-4 h-4 text-[#C5A059]" />
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#F8F6F2]">{addr.full_name}</p>
                      <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} - {addr.pincode}
                      </p>
                      <p className="text-[11px] text-neutral-500 mt-1">{addr.phone}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6 rounded-2xl bg-[#121216] border border-[#C5A059]/30">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[#F8F6F2] flex items-center gap-2 mb-3">
                <CreditCard className="w-4 h-4 text-[#C5A059]" /> 2. Server-Verified Online Payment
              </h3>
              <p className="text-xs text-neutral-300 leading-relaxed mb-4">
                All orders are processed via Razorpay’s PCI-DSS Level 1 online gateway with server-side signature and
                webhook verification. <strong className="text-[#C5A059]">Cash on Delivery is never offered.</strong>
              </p>
              <div className="flex flex-wrap gap-2 text-[11px] text-neutral-300">
                <span className="px-3 py-1.5 rounded-lg bg-[#0B0B0D] border border-white/10 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" /> UPI / QR Instant
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-[#0B0B0D] border border-white/10">
                  Visa / Mastercard / RuPay
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-[#0B0B0D] border border-white/10">NetBanking</span>
              </div>
            </div>

            {paymentError && (
              <div className="p-4 rounded-2xl bg-red-950/70 border border-red-500/40 text-xs text-red-100 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{paymentError}</span>
              </div>
            )}
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5">
            <div className="p-5 sm:p-6 rounded-2xl bg-[#121216] border border-white/10 lg:sticky lg:top-24">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[#F8F6F2] mb-4">
                Order Summary ({cartCount} {cartCount === 1 ? 'Piece' : 'Pieces'})
              </h3>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1 mb-5">
                {cart.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 text-xs">
                    <img
                      src={item.product.images[0]?.image_url}
                      alt={item.product.name}
                      className="w-12 h-14 object-cover rounded-lg shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[#F8F6F2] truncate">{item.product.name}</p>
                      <p className="text-neutral-400 truncate">
                        {item.size} • {item.color} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold text-[#F8F6F2] shrink-0">
                      {formatINR(item.product.discounted_price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Coupon Input */}
              {appliedCoupon ? (
                <div className="mb-5 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-emerald-300 font-semibold">
                    <Tag className="w-3.5 h-3.5" /> {appliedCoupon.code} applied
                  </span>
                  <button onClick={removeCoupon} className="text-neutral-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2 mb-5">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon code (e.g. SCISSORS15)"
                    className="flex-1 min-w-0 bg-[#0B0B0D] border border-white/15 rounded-lg px-3 py-2 text-xs uppercase text-[#F8F6F2] outline-none focus:border-[#C5A059]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (applyCouponCode(couponInput)) setCouponInput('');
                    }}
                    className="px-4 py-2 bg-white/10 hover:bg-[#C5A059] hover:text-[#0B0B0D] text-xs font-semibold rounded-lg transition-colors shrink-0"
                  >
                    Apply
                  </button>
                </div>
              )}

              <div className="space-y-2.5 pt-4 border-t border-white/10 text-xs">
                <div className="flex justify-between text-neutral-400">
                  <span>Subtotal</span>
                  <span className="text-[#F8F6F2]">{formatINR(cartSubtotal)}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Privilege Discount ({appliedCoupon?.code})</span>
                    <span>-{formatINR(couponDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-neutral-400">
                  <span>Insured Courier Shipping</span>
                  <span className="text-[#F8F6F2]">
                    {shippingCharge === 0 ? 'Complimentary' : formatINR(shippingCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#F8F6F2] pt-3 border-t border-white/10">
                  <span>Total Payable</span>
                  <span className="text-[#C5A059]">{formatINR(finalPayable)}</span>
                </div>
              </div>

              <button
                onClick={handlePayOnline}
                disabled={isProcessing}
                className="w-full mt-6 py-4 bg-[#C5A059] hover:bg-[#d6b26b] disabled:opacity-50 text-[#0B0B0D] font-bold text-xs uppercase tracking-[0.18em] rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Processing Secure Gateway...
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    Pay {formatINR(finalPayable)} Online
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Address Modal */}
      {newAddressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setNewAddressModal(false)} className="fixed inset-0 bg-black/80" />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#141418] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-[#F8F6F2]">Add Delivery Address</h3>
              <button onClick={() => setNewAddressModal(false)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddAddress} className="space-y-3 text-xs">
              <input
                required
                placeholder="Label (Home / Office)"
                value={addrForm.label}
                onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <input
                required
                placeholder="Recipient Full Name"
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
                Save Delivery Address
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
