import { createContext, useContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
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

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface StoreContextValue {
  // Auth
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isOwner: boolean;
  authLoading: boolean;
  dbNeedsMigration: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ error?: string }>;
  updateProfile: (fullName: string, phone: string) => Promise<{ error?: string }>;

  // Data
  loadingCatalog: boolean;
  products: ProductWithDetails[];
  publishedProducts: ProductWithDetails[];
  categories: Category[];
  banners: Banner[];
  heroBanner: Banner;
  coupons: Coupon[];
  reviews: Review[];
  orders: OrderWithDetails[];
  addresses: Address[];
  customers: Profile[];
  contactMessages: ContactMessage[];

  // Cart & Wishlist
  cart: CartItemWithProduct[];
  cartCount: number;
  cartSubtotal: number;
  appliedCoupon: Coupon | null;
  couponDiscount: number;
  shippingCharge: number;
  finalPayable: number;
  wishlist: string[];
  addToCart: (product: ProductWithDetails, size: string, color: string, qty?: number, openDrawer?: boolean) => void;
  updateCartQty: (idx: number, delta: number) => void;
  updateCartSize: (idx: number, newSize: string) => void;
  updateCartColor: (idx: number, newColor: string) => void;
  removeFromCart: (idx: number) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  applyCouponCode: (code: string) => boolean;
  removeCoupon: () => void;
  addAddress: (addr: Omit<Address, 'id' | 'user_id' | 'created_at'>) => Promise<Address | null>;
  deleteAddress: (id: string) => Promise<void>;
  setDefaultAddress: (id: string) => Promise<void>;

  // Drawers & Modals
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  wishlistDrawerOpen: boolean;
  setWishlistDrawerOpen: (open: boolean) => void;
  sizeGuideOpen: boolean;
  setSizeGuideOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;

  // Notifications
  toasts: ToastMessage[];
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;

  // Customer & Public Submissions
  addReview: (review: Omit<Review, 'id' | 'created_at'>) => Promise<void>;
  editReview: (id: string, rating: number, title: string, comment: string) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;
  subscribeNewsletter: (email: string) => Promise<boolean>;
  submitContactMessage: (payload: { name: string; email: string; subject: string; message: string }) => Promise<boolean>;

  // Admin & Order Actions
  upsertProduct: (product: ProductWithDetails) => Promise<boolean>;
  deleteProduct: (id: string) => Promise<void>;
  uploadProductImage: (file: File) => Promise<string | null>;
  upsertCategory: (cat: Partial<Category> & { name: string; department: 'clothing' | 'accessories' }) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus, awb?: string, courier?: string) => Promise<void>;
  triggerShiprocketDispatch: (orderId: string, action?: 'create' | 'sync_tracking') => Promise<{ error?: string }>;
  addOrderRecord: (order: OrderWithDetails) => void;
  updateHeroBanner: (banner: Banner) => Promise<void>;
  upsertBanner: (banner: Partial<Banner> & { title: string; image_url: string; slot: string }) => Promise<void>;
  deleteBanner: (id: string) => Promise<void>;
  toggleCoupon: (id: string) => Promise<void>;
  createCoupon: (coupon: Omit<Coupon, 'id'>) => Promise<void>;
  deleteCoupon: (id: string) => Promise<void>;
  moderateReview: (id: string, approved: boolean) => Promise<void>;
  updateContactMessageStatus: (id: string, status: ContactMessage['status']) => Promise<void>;
  refreshData: () => Promise<void>;
}

export const StoreContext = createContext<StoreContextValue | null>(null);

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
};
