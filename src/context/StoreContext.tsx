import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  formatINR,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_HERO,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
} from '../data/seedCatalog';
import type {
  Address,
  Banner,
  CartItemWithProduct,
  Category,
  ContactMessage,
  Coupon,
  OrderStatus,
  OrderWithDetails,
  ProductWithDetails,
  Profile,
  Review,
} from '../types/database';
import { StoreContext, type ToastMessage } from './useStore';

interface CartEntry {
  product_id: string;
  size: string;
  color: string;
  quantity: number;
}

const isUuid = (val?: string | null): boolean =>
  Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [authLoading, setAuthLoading] = useState(() => isSupabaseConfigured);
  const [dbNeedsMigration, setDbNeedsMigration] = useState(false);

  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [products, setProducts] = useState<ProductWithDetails[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [banners, setBanners] = useState<Banner[]>([INITIAL_HERO]);
  const [coupons, setCoupons] = useState<Coupon[]>(INITIAL_COUPONS);
  const [reviews, setReviews] = useState<Review[]>(INITIAL_REVIEWS);
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [customers, setCustomers] = useState<Profile[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);

  const [cartId, setCartId] = useState<string | null>(null);
  const [wishlistId, setWishlistId] = useState<string | null>(null);

  const [cartEntries, setCartEntries] = useState<CartEntry[]>(() => {
    try {
      const saved = localStorage.getItem('sc_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('sc_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [wishlistDrawerOpen, setWishlistDrawerOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  // Persist guest cart & wishlist locally as backup
  useEffect(() => {
    try {
      localStorage.setItem('sc_cart', JSON.stringify(cartEntries));
    } catch {
      // ignore storage quota errors
    }
  }, [cartEntries]);

  useEffect(() => {
    try {
      localStorage.setItem('sc_wishlist', JSON.stringify(wishlist));
    } catch {
      // ignore storage quota errors
    }
  }, [wishlist]);

  // Hydrate Supabase Auth
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setAuthLoading(false);

      if (nextSession?.user && (event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY')) {
        const hasAuthTokens =
          window.location.hash.includes('access_token=') ||
          window.location.search.includes('code=');
        if (hasAuthTokens) {
          if (event === 'PASSWORD_RECOVERY' || window.location.hash.includes('type=recovery')) {
            notify('Recovery link verified! You can now set a new password in Profile & Security.');
          } else if (window.location.hash.includes('type=signup') || window.location.search.includes('code=')) {
            notify('Email confirmed! Welcome to scissors.closet.');
          }
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }

      if (!nextSession?.user) {
        setProfile(null);
        setIsOwner(false);
        setAddresses([]);
        setOrders([]);
        setCartId(null);
        setWishlistId(null);
        setCustomers([]);
        setContactMessages([]);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [notify]);

  // Load authenticated user's profile, role, addresses, persisted cart & persisted wishlist
  useEffect(() => {
    if (!isSupabaseConfigured || !user) return;

    let cancelled = false;
    const loadUserContext = async () => {
      const [{ data: prof }, { data: roleRow }, { data: addrRows }, { data: cartRow }, { data: wishRow }] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
          supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
          supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false }),
          supabase.from('carts').select('id, cart_items(product_id, size, color, quantity)').eq('user_id', user.id).maybeSingle(),
          supabase.from('wishlists').select('id, wishlist_items(product_id)').eq('user_id', user.id).maybeSingle(),
        ]);

      if (cancelled) return;
      if (prof) setProfile(prof as Profile);
      setIsOwner(roleRow?.role === 'owner');
      if (addrRows) setAddresses(addrRows as Address[]);

      if (cartRow) {
        setCartId(cartRow.id);
        const dbItems = ((cartRow.cart_items as CartEntry[]) || []).map((ci) => ({
          product_id: ci.product_id,
          size: ci.size,
          color: ci.color,
          quantity: ci.quantity,
        }));
        if (dbItems.length > 0) {
          setCartEntries(dbItems);
        } else {
          // Sync any valid UUID guest cart items into DB cart on login
          const validGuestItems = cartEntries.filter((g) => isUuid(g.product_id));
          if (validGuestItems.length > 0) {
            await supabase.from('cart_items').upsert(
              validGuestItems.map((g) => ({
                cart_id: cartRow.id,
                product_id: g.product_id,
                size: g.size,
                color: g.color,
                quantity: g.quantity,
              })),
              { onConflict: 'cart_id,product_id,size,color' }
            );
          }
        }
      }

      if (wishRow) {
        setWishlistId(wishRow.id);
        const dbWish = ((wishRow.wishlist_items as Array<{ product_id: string }>) || []).map(
          (wi) => wi.product_id
        );
        if (dbWish.length > 0) {
          setWishlist(dbWish);
        } else {
          const validGuestWish = wishlist.filter((id) => isUuid(id));
          if (validGuestWish.length > 0) {
            await supabase.from('wishlist_items').upsert(
              validGuestWish.map((pid) => ({ wishlist_id: wishRow.id, product_id: pid })),
              { onConflict: 'wishlist_id,product_id' }
            );
          }
        }
      }
    };

    loadUserContext();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const refreshData = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoadingCatalog(true);
    try {
      const [
        { data: catData, error: catErr },
        { data: prodData },
        { data: bannerData },
        { data: couponData },
        { data: revData },
      ] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase
          .from('products')
          .select('*, categories(name), product_images(*), product_variants(*, inventory(quantity))')
          .order('created_at', { ascending: false }),
        supabase.from('banners').select('*').order('sort_order', { ascending: true }),
        supabase.from('coupons').select('*').order('created_at', { ascending: false }),
        supabase.from('reviews').select('*').order('created_at', { ascending: false }),
      ]);

      if (catErr && (catErr.code === '42P01' || catErr.message?.includes('Not Found') || catErr.code === 'PGRST205')) {
        setDbNeedsMigration(true);
        return;
      }
      setDbNeedsMigration(false);

      if (catData && catData.length > 0) setCategories(catData as Category[]);
      if (bannerData && bannerData.length > 0) setBanners(bannerData as Banner[]);
      if (couponData) setCoupons(couponData as Coupon[]);
      if (revData && revData.length > 0) setReviews(revData as Review[]);

      if (prodData && prodData.length > 0) {
        const mapped: ProductWithDetails[] = prodData.map((p: Record<string, unknown>) => {
          const imgs = ((p.product_images as Array<Record<string, unknown>>) || []).sort(
            (a, b) => Number(a.sort_order) - Number(b.sort_order)
          );
          const vars = (p.product_variants as Array<Record<string, unknown>>) || [];
          const sizes = Array.from(new Set(vars.map((v) => String(v.size))));
          const colors = Array.from(new Set(vars.map((v) => String(v.color))));
          const totalStock = vars.reduce((acc, v) => {
            const inv = v.inventory as { quantity?: number } | Array<{ quantity?: number }> | null;
            const qty = Array.isArray(inv) ? inv[0]?.quantity ?? 0 : inv?.quantity ?? 0;
            return acc + qty;
          }, 0);

          return {
            ...(p as unknown as ProductWithDetails),
            category_name: ((p.categories as { name?: string } | null)?.name) || 'Collection',
            images: imgs as unknown as ProductWithDetails['images'],
            variants: vars.map((v) => {
              const inv = v.inventory as { quantity?: number } | Array<{ quantity?: number }> | null;
              const qty = Array.isArray(inv) ? inv[0]?.quantity ?? 0 : inv?.quantity ?? 0;
              return { ...(v as unknown as ProductWithDetails['variants'][0]), stock_quantity: qty };
            }),
            sizes: sizes.length > 0 ? sizes : ['Free Size'],
            colors: colors.length > 0 ? colors : ['Obsidian Black'],
            total_stock: totalStock,
          };
        });
        setProducts(mapped);
      }

      if (user) {
        const { data: ordData } = await supabase
          .from('orders')
          .select('*, order_items(*), payments(*), shipments(*, shipment_events(*))')
          .order('created_at', { ascending: false });

        if (ordData) {
          const mappedOrders: OrderWithDetails[] = ordData.map((o: Record<string, unknown>) => {
            const shipRaw = Array.isArray(o.shipments) ? o.shipments[0] : o.shipments;
            const payRaw = Array.isArray(o.payments) ? o.payments[0] : o.payments;
            const shipEvents = shipRaw
              ? (((shipRaw as Record<string, unknown>).shipment_events as Array<Record<string, unknown>>) || []).sort(
                  (a, b) => new Date(String(a.event_time)).getTime() - new Date(String(b.event_time)).getTime()
                )
              : [];

            return {
              ...(o as unknown as OrderWithDetails),
              items: (o.order_items as OrderWithDetails['items']) || [],
              payment: (payRaw as OrderWithDetails['payment']) || null,
              shipment: shipRaw
                ? ({
                    ...(shipRaw as Record<string, unknown>),
                    events: shipEvents,
                  } as unknown as OrderWithDetails['shipment'])
                : null,
            };
          });
          setOrders(mappedOrders);
        }

        if (isOwner) {
          const [{ data: custRows }, { data: msgRows }] = await Promise.all([
            supabase.from('profiles').select('*').order('created_at', { ascending: false }),
            supabase.from('contact_messages').select('*').order('created_at', { ascending: false }),
          ]);
          if (custRows) setCustomers(custRows as Profile[]);
          if (msgRows) setContactMessages(msgRows as ContactMessage[]);
        }
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [user, isOwner]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshData();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshData]);

  const heroBanner = useMemo(() => {
    return banners.find((b) => b.slot === 'hero' && b.is_active) || INITIAL_HERO;
  }, [banners]);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.is_published),
    [products]
  );

  // Sync cart items helper to Supabase
  const syncCartItemToDb = useCallback(
    async (entry: CartEntry) => {
      if (!isSupabaseConfigured || !user || !cartId || !isUuid(entry.product_id)) return;
      await supabase.from('cart_items').upsert(
        {
          cart_id: cartId,
          product_id: entry.product_id,
          size: entry.size,
          color: entry.color,
          quantity: entry.quantity,
        },
        { onConflict: 'cart_id,product_id,size,color' }
      );
    },
    [user, cartId]
  );

  // Cart Computations
  const cart: CartItemWithProduct[] = useMemo(() => {
    return cartEntries
      .map((entry) => {
        const product = products.find((p) => p.id === entry.product_id);
        if (!product) return null;
        return { ...entry, product };
      })
      .filter((x): x is CartItemWithProduct => x !== null);
  }, [cartEntries, products]);

  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.product.discounted_price * c.quantity, 0),
    [cart]
  );

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon || cartSubtotal === 0) return 0;
    if (cartSubtotal < appliedCoupon.min_order_amount) return 0;
    let disc = 0;
    if (appliedCoupon.discount_type === 'percent') {
      disc = Math.round((cartSubtotal * appliedCoupon.discount_value) / 100);
      if (appliedCoupon.max_discount_amount) {
        disc = Math.min(disc, appliedCoupon.max_discount_amount);
      }
    } else {
      disc = Math.min(appliedCoupon.discount_value, cartSubtotal);
    }
    return disc;
  }, [appliedCoupon, cartSubtotal]);

  const shippingCharge = useMemo(() => {
    if (cartSubtotal === 0) return 0;
    return cartSubtotal - couponDiscount >= 4999 ? 0 : 199;
  }, [cartSubtotal, couponDiscount]);

  const finalPayable = Math.max(0, cartSubtotal - couponDiscount + shippingCharge);

  // Auth Methods
  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured yet.' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    notify('Signed in successfully.');
    return {};
  };

  const getRedirectOrigin = () => {
    const envSite = import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined;
    if (envSite) return envSite.replace(/\/$/, '');
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'https://scissors-closet.abd21.workers.dev';
    }
    return window.location.origin;
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured yet.' };
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${getRedirectOrigin()}/account`,
      },
    });
    if (error) return { error: error.message };
    notify('Account created! Please check your email to verify your address.');
    return {};
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSession(null);
    setProfile(null);
    setIsOwner(false);
    setOrders([]);
    setAddresses([]);
    notify('Signed out.', 'info');
  };

  const sendPasswordReset = async (email: string) => {
    if (!isSupabaseConfigured) return { error: 'Supabase not configured.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getRedirectOrigin()}/account`,
    });
    if (error) return { error: error.message };
    notify('Password reset link sent to your email.');
    return {};
  };

  const updatePassword = async (newPassword: string) => {
    if (!isSupabaseConfigured) return { error: 'Supabase not configured.' };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    notify('Password updated securely.');
    return {};
  };

  const updateProfile = async (fullName: string, phone: string) => {
    if (!isSupabaseConfigured || !user) return { error: 'Please sign in first.' };
    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name: fullName, phone, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select()
      .single();
    if (error) return { error: error.message };
    if (data) setProfile(data as Profile);
    notify('Profile details updated.');
    return {};
  };

  // Cart & Wishlist Actions
  const addToCart = (
    product: ProductWithDetails,
    size: string,
    color: string,
    qty = 1,
    openDrawer = true
  ) => {
    if (product.total_stock <= 0) {
      notify('This piece is currently out of stock.', 'error');
      return;
    }
    const chosenSize = size || product.sizes[0] || 'Free Size';
    const chosenColor = color || product.colors[0] || 'Obsidian Black';
    const variant = product.variants.find((v) => v.size === chosenSize && v.color === chosenColor);
    const maxVariantStock = variant?.stock_quantity ?? product.total_stock;

    if (maxVariantStock <= 0) {
      notify(`Selected option (${chosenSize} / ${chosenColor}) is out of stock.`, 'error');
      return;
    }

    let nextEntry: CartEntry = {
      product_id: product.id,
      size: chosenSize,
      color: chosenColor,
      quantity: Math.min(maxVariantStock, qty),
    };

    setCartEntries((prev) => {
      const idx = prev.findIndex(
        (i) => i.product_id === product.id && i.size === chosenSize && i.color === chosenColor
      );
      if (idx > -1) {
        const copy = [...prev];
        const updatedQty = Math.min(maxVariantStock, copy[idx].quantity + qty);
        nextEntry = { ...copy[idx], quantity: updatedQty };
        copy[idx] = nextEntry;
        return copy;
      }
      return [...prev, nextEntry];
    });

    void syncCartItemToDb(nextEntry);
    notify(`Added "${product.name}" to your shopping bag.`);
    if (openDrawer) setCartDrawerOpen(true);
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCartEntries((prev) => {
      const copy = [...prev];
      const item = copy[idx];
      if (!item) return prev;
      const prod = products.find((p) => p.id === item.product_id);
      const variant = prod?.variants.find((v) => v.size === item.size && v.color === item.color);
      const maxStock = variant?.stock_quantity ?? prod?.total_stock ?? 99;
      const next = item.quantity + delta;
      if (next <= 0) {
        copy.splice(idx, 1);
        if (isSupabaseConfigured && user && cartId && isUuid(item.product_id)) {
          void supabase
            .from('cart_items')
            .delete()
            .eq('cart_id', cartId)
            .eq('product_id', item.product_id)
            .eq('size', item.size)
            .eq('color', item.color);
        }
      } else if (next <= maxStock) {
        const updated = { ...item, quantity: next };
        copy[idx] = updated;
        void syncCartItemToDb(updated);
      } else {
        notify(`Only ${maxStock} units available in stock.`, 'error');
      }
      return copy;
    });
  };

  const updateCartSize = (idx: number, newSize: string) => {
    setCartEntries((prev) => {
      const copy = [...prev];
      const old = copy[idx];
      if (!old) return prev;
      const updated = { ...old, size: newSize };
      copy[idx] = updated;
      if (isSupabaseConfigured && user && cartId && isUuid(old.product_id)) {
        void supabase
          .from('cart_items')
          .update({ size: newSize })
          .eq('cart_id', cartId)
          .eq('product_id', old.product_id)
          .eq('size', old.size)
          .eq('color', old.color);
      }
      return copy;
    });
  };

  const updateCartColor = (idx: number, newColor: string) => {
    setCartEntries((prev) => {
      const copy = [...prev];
      const old = copy[idx];
      if (!old) return prev;
      const updated = { ...old, color: newColor };
      copy[idx] = updated;
      if (isSupabaseConfigured && user && cartId && isUuid(old.product_id)) {
        void supabase
          .from('cart_items')
          .update({ color: newColor })
          .eq('cart_id', cartId)
          .eq('product_id', old.product_id)
          .eq('size', old.size)
          .eq('color', old.color);
      }
      return copy;
    });
  };

  const removeFromCart = (idx: number) => {
    const target = cartEntries[idx];
    setCartEntries((prev) => prev.filter((_, i) => i !== idx));
    if (target && isSupabaseConfigured && user && cartId && isUuid(target.product_id)) {
      void supabase
        .from('cart_items')
        .delete()
        .eq('cart_id', cartId)
        .eq('product_id', target.product_id)
        .eq('size', target.size)
        .eq('color', target.color);
    }
    notify('Removed item from bag.', 'info');
  };

  const clearCart = () => {
    setCartEntries([]);
    setAppliedCoupon(null);
    if (isSupabaseConfigured && user && cartId) {
      void supabase.from('cart_items').delete().eq('cart_id', cartId);
    }
  };

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      if (isSupabaseConfigured && user && wishlistId && isUuid(productId)) {
        if (exists) {
          void supabase
            .from('wishlist_items')
            .delete()
            .eq('wishlist_id', wishlistId)
            .eq('product_id', productId);
        } else {
          void supabase
            .from('wishlist_items')
            .upsert({ wishlist_id: wishlistId, product_id: productId }, { onConflict: 'wishlist_id,product_id' });
        }
      }
      if (exists) {
        notify('Removed from wishlist.', 'info');
        return prev.filter((id) => id !== productId);
      }
      notify('Saved to your wishlist.');
      return [...prev, productId];
    });
  };

  const applyCouponCode = (codeInput: string) => {
    const code = codeInput.trim().toUpperCase();
    if (!code) return false;
    const found = coupons.find((c) => c.code === code && c.is_active);
    if (!found) {
      notify('Invalid or expired coupon code.', 'error');
      return false;
    }
    if (new Date(found.expires_at).getTime() < Date.now()) {
      notify('This coupon has expired.', 'error');
      return false;
    }
    if (cartSubtotal < found.min_order_amount) {
      notify(`Minimum order of ${formatINR(found.min_order_amount)} required for ${found.code}.`, 'error');
      return false;
    }
    setAppliedCoupon(found);
    notify(`Coupon ${found.code} applied!`);
    return true;
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    notify('Coupon removed.', 'info');
  };

  const addAddress = async (addr: Omit<Address, 'id' | 'user_id' | 'created_at'>) => {
    if (isSupabaseConfigured && user) {
      if (addr.is_default) {
        await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
      }
      const { data, error } = await supabase
        .from('addresses')
        .insert({ ...addr, user_id: user.id })
        .select()
        .single();
      if (error) {
        notify(error.message, 'error');
        return null;
      }
      setAddresses((prev) => [data as Address, ...prev]);
      notify('Delivery address saved.');
      return data as Address;
    }
    notify('Please sign in to save delivery addresses.', 'error');
    return null;
  };

  const deleteAddress = async (id: string) => {
    if (isSupabaseConfigured && user) {
      const { error } = await supabase.from('addresses').delete().eq('id', id).eq('user_id', user.id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
    }
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    notify('Address deleted.', 'info');
  };

  const setDefaultAddress = async (id: string) => {
    if (!isSupabaseConfigured || !user) return;
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
    await supabase.from('addresses').update({ is_default: true }).eq('id', id).eq('user_id', user.id);
    setAddresses((prev) => prev.map((a) => ({ ...a, is_default: a.id === id })));
    notify('Default delivery address updated.');
  };

  // Admin & Store Operations
  const uploadProductImage = async (file: File): Promise<string | null> => {
    if (!isSupabaseConfigured) {
      notify('Supabase Storage is not configured.', 'error');
      return null;
    }
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) {
      notify(`Upload failed: ${error.message}`, 'error');
      return null;
    }
    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    return data.publicUrl;
  };

  const upsertProduct = async (product: ProductWithDetails): Promise<boolean> => {
    if (!isSupabaseConfigured || !isOwner) {
      notify('Owner authentication required to save products.', 'error');
      return false;
    }

    const cat = categories.find((c) => c.name === product.category_name || c.id === product.category_id);
    const slugBase = (product.slug || product.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const { data: savedProd, error } = await supabase
      .from('products')
      .upsert({
        ...(isUuid(product.id) ? { id: product.id } : {}),
        category_id: cat?.id || null,
        name: product.name,
        slug: isUuid(product.id) ? slugBase : `${slugBase}-${Date.now().toString(36).slice(-4)}`,
        department: product.department,
        sub_tag: product.sub_tag,
        description: product.description,
        original_price: product.original_price,
        discounted_price: product.discounted_price,
        specs: product.specs,
        is_featured: product.is_featured,
        is_new_arrival: product.is_new_arrival,
        is_trending: product.is_trending,
        is_bestseller: product.is_bestseller,
        is_published: product.is_published,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error || !savedProd) {
      notify(error?.message || 'Failed to save product.', 'error');
      return false;
    }

    // 1. Sync Product Images
    await supabase.from('product_images').delete().eq('product_id', savedProd.id);
    const validImages = product.images.filter((img) => img.image_url?.trim());
    if (validImages.length > 0) {
      await supabase.from('product_images').insert(
        validImages.map((img, i) => ({
          product_id: savedProd.id,
          image_url: img.image_url.trim(),
          storage_path: img.storage_path || null,
          alt_text: img.alt_text || product.name,
          sort_order: i,
          is_primary: i === 0,
        }))
      );
    }

    // 2. Sync Product Variants & Inventory safely
    const desiredSizes = product.sizes.length > 0 ? product.sizes : ['Free Size'];
    const desiredColors = product.colors.length > 0 ? product.colors : ['Obsidian Black'];
    const perVariantStock = Math.max(
      0,
      Math.floor(product.total_stock / Math.max(1, desiredSizes.length * desiredColors.length))
    );
    const remainder = Math.max(0, product.total_stock - perVariantStock * desiredSizes.length * desiredColors.length);

    const { data: existingVars } = await supabase
      .from('product_variants')
      .select('id, size, color')
      .eq('product_id', savedProd.id);

    const existingMap = new Map<string, string>(
      (existingVars || []).map((v) => [`${v.size}__${v.color}`, v.id])
    );

    const keepKeys = new Set<string>();
    let idx = 0;
    for (const sz of desiredSizes) {
      for (const col of desiredColors) {
        const key = `${sz}__${col}`;
        keepKeys.add(key);
        const matchedVariant = product.variants.find((v) => v.size === sz && v.color === col);
        const qty =
          matchedVariant?.stock_quantity !== undefined && existingMap.has(key)
            ? matchedVariant.stock_quantity
            : perVariantStock + (idx === 0 ? remainder : 0);

        let variantId = existingMap.get(key);
        if (!variantId) {
          const sku = `${savedProd.id.slice(0, 6).toUpperCase()}-${sz.replace(/\s+/g, '').toUpperCase()}-${col
            .replace(/\s+/g, '')
            .slice(0, 4)
            .toUpperCase()}-${idx}`;
          const { data: insertedVar } = await supabase
            .from('product_variants')
            .insert({
              product_id: savedProd.id,
              size: sz,
              color: col,
              sku,
              is_active: true,
            })
            .select('id')
            .single();
          variantId = insertedVar?.id;
        }

        if (variantId) {
          await supabase
            .from('inventory')
            .upsert({ variant_id: variantId, quantity: Math.max(0, qty), updated_at: new Date().toISOString() });
        }
        idx += 1;
      }
    }

    // Remove obsolete variants
    for (const [key, varId] of existingMap.entries()) {
      if (!keepKeys.has(key)) {
        await supabase.from('product_variants').delete().eq('id', varId);
      }
    }

    await refreshData();
    notify(`Saved "${product.name}" to database.`);
    return true;
  };

  const deleteProduct = async (id: string) => {
    if (isSupabaseConfigured && isOwner && isUuid(id)) {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
    }
    setProducts((prev) => prev.filter((p) => p.id !== id));
    notify('Product deleted.', 'info');
  };

  const upsertCategory = async (
    cat: Partial<Category> & { name: string; department: 'clothing' | 'accessories' }
  ) => {
    const slug = cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (isSupabaseConfigured && isOwner) {
      const { data, error } = await supabase
        .from('categories')
        .upsert({
          ...(cat.id && isUuid(cat.id) ? { id: cat.id } : {}),
          name: cat.name,
          slug,
          department: cat.department,
          description: cat.description ?? null,
          sort_order: cat.sort_order ?? categories.length + 1,
          is_active: cat.is_active ?? true,
        })
        .select()
        .single();
      if (error) {
        notify(error.message, 'error');
        return;
      }
      if (data) {
        await refreshData();
        notify(`Category "${cat.name}" saved.`);
      }
    }
  };

  const deleteCategory = async (id: string) => {
    if (isSupabaseConfigured && isOwner && isUuid(id)) {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
    }
    setCategories((prev) => prev.filter((c) => c.id !== id));
    notify('Category removed.', 'info');
  };

  const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    awb?: string,
    courier?: string
  ) => {
    if (!isSupabaseConfigured || !isOwner) return;

    const { error } = await supabase
      .from('orders')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', orderId);

    if (error) {
      notify(error.message, 'error');
      return;
    }

    const ord = orders.find((o) => o.id === orderId);
    if (ord?.shipment) {
      await supabase
        .from('shipments')
        .update({
          current_status: status,
          ...(awb !== undefined ? { awb_number: awb || null } : {}),
          ...(courier !== undefined ? { courier_name: courier || null } : {}),
          ...(awb ? { tracking_url: `https://shiprocket.co/tracking/${awb}` } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', ord.shipment.id);

      await supabase.from('shipment_events').insert({
        shipment_id: ord.shipment.id,
        status,
        location: 'scissors.closet Fulfillment Center',
        note: awb ? `Updated to ${status} (AWB: ${awb})` : `Order status updated to ${status}`,
      });
    } else if (awb || courier) {
      const { data: newShip } = await supabase
        .from('shipments')
        .insert({
          order_id: orderId,
          provider: 'shiprocket',
          courier_name: courier || null,
          awb_number: awb || null,
          tracking_url: awb ? `https://shiprocket.co/tracking/${awb}` : null,
          current_status: status,
        })
        .select()
        .single();
      if (newShip) {
        await supabase.from('shipment_events').insert({
          shipment_id: newShip.id,
          status,
          location: 'scissors.closet Fulfillment Center',
          note: `Shipment initialized (${awb ? `AWB: ${awb}` : status})`,
        });
      }
    }

    await refreshData();
    notify(`Order updated to ${status}.`);
  };

  const triggerShiprocketDispatch = async (
    orderId: string,
    action: 'create' | 'sync_tracking' = 'create'
  ): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured || !isOwner) {
      return { error: 'Owner authentication required.' };
    }
    const { data, error } = await supabase.functions.invoke('shiprocket-dispatch', {
      body: { order_id: orderId, action },
    });
    if (error) {
      return { error: error.message };
    }
    if (data?.error) {
      return { error: data.error };
    }
    await refreshData();
    notify(action === 'sync_tracking' ? 'Live courier tracking synced.' : 'Shiprocket shipment created!');
    return {};
  };

  const addOrderRecord = (order: OrderWithDetails) => {
    setOrders((prev) => [order, ...prev]);
    void refreshData();
  };

  const updateHeroBanner = async (banner: Banner) => {
    if (isSupabaseConfigured && isOwner) {
      const { error } = await supabase.from('banners').upsert({
        ...(isUuid(banner.id) ? { id: banner.id } : {}),
        slot: banner.slot,
        badge: banner.badge,
        title: banner.title,
        subtitle: banner.subtitle,
        cta_text: banner.cta_text,
        cta_link: banner.cta_link,
        image_url: banner.image_url,
        is_active: banner.is_active,
        sort_order: banner.sort_order,
      });
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshData();
      notify('Banner updated live!');
    }
  };

  const upsertBanner = async (banner: Partial<Banner> & { title: string; image_url: string; slot: string }) => {
    if (!isSupabaseConfigured || !isOwner) return;
    const { error } = await supabase.from('banners').upsert({
      ...(banner.id && isUuid(banner.id) ? { id: banner.id } : {}),
      slot: banner.slot,
      badge: banner.badge ?? null,
      title: banner.title,
      subtitle: banner.subtitle ?? null,
      cta_text: banner.cta_text ?? 'Explore',
      cta_link: banner.cta_link ?? '/shop',
      image_url: banner.image_url,
      is_active: banner.is_active ?? true,
      sort_order: banner.sort_order ?? banners.length + 1,
    });
    if (error) {
      notify(error.message, 'error');
      return;
    }
    await refreshData();
    notify('Campaign banner saved.');
  };

  const deleteBanner = async (id: string) => {
    if (!isSupabaseConfigured || !isOwner || !isUuid(id)) return;
    await supabase.from('banners').delete().eq('id', id);
    await refreshData();
    notify('Banner deleted.', 'info');
  };

  const toggleCoupon = async (id: string) => {
    const target = coupons.find((c) => c.id === id);
    if (!target || !isSupabaseConfigured || !isOwner) return;
    await supabase.from('coupons').update({ is_active: !target.is_active }).eq('id', id);
    setCoupons((prev) => prev.map((c) => (c.id === id ? { ...c, is_active: !c.is_active } : c)));
    notify(`Coupon ${target.code} ${target.is_active ? 'paused' : 'activated'}.`);
  };

  const createCoupon = async (coupon: Omit<Coupon, 'id'>) => {
    if (!isSupabaseConfigured || !isOwner) return;
    const { error } = await supabase.from('coupons').insert({
      ...coupon,
      code: coupon.code.trim().toUpperCase(),
    });
    if (error) {
      notify(error.message, 'error');
      return;
    }
    await refreshData();
    notify(`Coupon ${coupon.code.toUpperCase()} created.`);
  };

  const deleteCoupon = async (id: string) => {
    if (isSupabaseConfigured && isOwner && isUuid(id)) {
      await supabase.from('coupons').delete().eq('id', id);
    }
    setCoupons((prev) => prev.filter((c) => c.id !== id));
    notify('Coupon deleted.', 'info');
  };

  const addReview = async (review: Omit<Review, 'id' | 'created_at'>) => {
    if (!isSupabaseConfigured || !user) {
      notify('Please sign in to submit a verified review.', 'error');
      return;
    }
    const { error } = await supabase.from('reviews').insert(review);
    if (error) {
      notify(error.message, 'error');
      return;
    }
    await refreshData();
    notify('Verified review published!');
  };

  const editReview = async (id: string, rating: number, title: string, comment: string) => {
    if (!isSupabaseConfigured || !user) return;
    const { error } = await supabase
      .from('reviews')
      .update({ rating, title, comment, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) {
      notify(error.message, 'error');
      return;
    }
    await refreshData();
    notify('Review updated.');
  };

  const moderateReview = async (id: string, approved: boolean) => {
    if (isSupabaseConfigured && isOwner) {
      await supabase.from('reviews').update({ is_approved: approved }).eq('id', id);
    }
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, is_approved: approved } : r)));
    notify(approved ? 'Review approved.' : 'Review hidden from public.', 'info');
  };

  const deleteReview = async (id: string) => {
    if (isSupabaseConfigured && user) {
      const { error } = await supabase.from('reviews').delete().eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
    }
    setReviews((prev) => prev.filter((r) => r.id !== id));
    notify('Review deleted.', 'info');
  };

  const subscribeNewsletter = async (email: string): Promise<boolean> => {
    const clean = email.trim().toLowerCase();
    if (!clean) return false;
    if (!isSupabaseConfigured) {
      notify('Database not configured yet.', 'error');
      return false;
    }
    const { error } = await supabase.from('newsletter_subscribers').insert({ email: clean });
    if (error) {
      if (error.code === '23505') {
        notify('You are already subscribed to Private Trunk Show dispatches.', 'info');
        return true;
      }
      notify(error.message, 'error');
      return false;
    }
    notify('Subscribed to scissors.closet Private Trunk Show dispatches.');
    return true;
  };

  const submitContactMessage = async (payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<boolean> => {
    if (!isSupabaseConfigured) return false;
    const { error } = await supabase.from('contact_messages').insert({
      user_id: user?.id ?? null,
      name: payload.name.trim(),
      email: payload.email.trim(),
      subject: payload.subject.trim() || 'Concierge Inquiry',
      message: payload.message.trim(),
    });
    if (error) {
      notify(error.message, 'error');
      return false;
    }
    notify('Your message has been sent to our concierge desk.');
    return true;
  };

  const updateContactMessageStatus = async (id: string, status: ContactMessage['status']) => {
    if (!isSupabaseConfigured || !isOwner) return;
    await supabase.from('contact_messages').update({ status }).eq('id', id);
    setContactMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    notify(`Inquiry marked as ${status.replace('_', ' ')}.`);
  };

  return (
    <StoreContext.Provider
      value={{
        session,
        user,
        profile,
        isOwner,
        authLoading,
        dbNeedsMigration,
        signIn,
        signUp,
        signOut,
        sendPasswordReset,
        updatePassword,
        updateProfile,
        loadingCatalog,
        products,
        publishedProducts,
        categories,
        banners,
        heroBanner,
        coupons,
        reviews,
        orders,
        addresses,
        customers,
        contactMessages,
        cart,
        cartCount,
        cartSubtotal,
        appliedCoupon,
        couponDiscount,
        shippingCharge,
        finalPayable,
        wishlist,
        addToCart,
        updateCartQty,
        updateCartSize,
        updateCartColor,
        removeFromCart,
        clearCart,
        toggleWishlist,
        applyCouponCode,
        removeCoupon,
        addAddress,
        deleteAddress,
        setDefaultAddress,
        cartDrawerOpen,
        setCartDrawerOpen,
        wishlistDrawerOpen,
        setWishlistDrawerOpen,
        sizeGuideOpen,
        setSizeGuideOpen,
        searchQuery,
        setSearchQuery,
        toasts,
        notify,
        addReview,
        editReview,
        deleteReview,
        subscribeNewsletter,
        submitContactMessage,
        upsertProduct,
        deleteProduct,
        uploadProductImage,
        upsertCategory,
        deleteCategory,
        updateOrderStatus,
        triggerShiprocketDispatch,
        addOrderRecord,
        updateHeroBanner,
        upsertBanner,
        deleteBanner,
        toggleCoupon,
        createCoupon,
        deleteCoupon,
        moderateReview,
        updateContactMessageStatus,
        refreshData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};
