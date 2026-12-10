export type DepartmentGroup = 'clothing' | 'accessories';

export type OrderStatus =
  | 'Payment Pending'
  | 'Payment Successful'
  | 'Order Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type PaymentStatus =
  | 'pending'
  | 'authorized'
  | 'captured'
  | 'failed'
  | 'refunded';

export type UserRole = 'customer' | 'owner';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  tier: string;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  department: DepartmentGroup;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  department: DepartmentGroup;
  sub_tag: string | null;
  description: string;
  original_price: number;
  discounted_price: number;
  discount_percentage: number;
  specs: Record<string, string>;
  is_featured: boolean;
  is_new_arrival: boolean;
  is_trending: boolean;
  is_bestseller: boolean;
  is_published: boolean;
  avg_rating: number;
  review_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  storage_path: string | null;
  alt_text: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  size: string;
  color: string;
  sku: string;
  price_override: number | null;
  is_active: boolean;
  stock_quantity?: number;
}

export interface ProductWithDetails extends Product {
  category_name: string;
  images: ProductImage[];
  variants: ProductVariant[];
  sizes: string[];
  colors: string[];
  total_stock: number;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  full_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  is_default: boolean;
  created_at: string;
}

export interface CartItemWithProduct {
  id?: string;
  product_id: string;
  variant_id?: string;
  size: string;
  color: string;
  quantity: number;
  product: ProductWithDetails;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  size: string;
  color: string;
  unit_price: number;
  quantity: number;
  image_url: string | null;
}

export interface PaymentRecord {
  id: string;
  order_id: string;
  gateway: string;
  gateway_order_id: string | null;
  transaction_id: string | null;
  method: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  verified_at: string | null;
  created_at: string;
}

export interface ShipmentEvent {
  id: string;
  shipment_id: string;
  status: string;
  location: string | null;
  note: string | null;
  event_time: string;
}

export interface ShipmentRecord {
  id: string;
  order_id: string;
  provider: string;
  external_shipment_id: string | null;
  courier_name: string | null;
  awb_number: string | null;
  tracking_url: string | null;
  estimated_delivery: string | null;
  current_status: string;
  events: ShipmentEvent[];
}

export interface OrderWithDetails {
  id: string;
  order_number: string;
  user_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: Record<string, string>;
  subtotal: number;
  discount_amount: number;
  shipping_charge: number;
  total_amount: number;
  coupon_code: string | null;
  status: OrderStatus;
  created_at: string;
  items: OrderItem[];
  payment: PaymentRecord | null;
  shipment: ShipmentRecord | null;
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  user_name: string;
  location?: string | null;
  rating: number;
  title: string;
  comment: string;
  is_verified_purchase: boolean;
  is_approved: boolean;
  created_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  expires_at: string;
  is_active: boolean;
  description: string | null;
}

export interface Banner {
  id: string;
  slot: string;
  badge: string | null;
  title: string;
  subtitle: string | null;
  cta_text: string | null;
  cta_link: string | null;
  image_url: string;
  is_active: boolean;
  sort_order: number;
}

export interface ContactMessage {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: 'new' | 'in_progress' | 'resolved';
  created_at: string;
}
