export type RouteKey =
  | 'home'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'cookies'
  | 'gift-cards'
  | 'product'
  | 'admin';

export type ProductCategory = 'all' | 'oils' | 'cleansers' | 'supplements' | 'combos' | 'gifts';

export interface ProductVariant {
  id: string;
  label: string;
  priceInr: number;
  mrpInr: number;
  inStock: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  category: Exclude<ProductCategory, 'all'>;
  categoryLabel: string;
  imageUrl: string;
  imagePosition?: string;
  shortNote: string;
  description: string;
  keyHerbs: string[];
  howToUse: string;
  originNote: string;
  rating: number;
  reviewCount: number;
  tag?: string;
  galleryImages?: string[];
  variants: ProductVariant[];
}

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  unitPriceInr: number;
  mrpInr: number;
  quantity: number;
  imageUrl: string;
  imagePosition?: string;
}

export interface ShippingAddress {
  customerName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  deliveryNotes: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
}

export type OrderStatus = 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  deliveryNotes?: string;
  paymentMethod: 'COD';
  paymentStatus: 'pending_cod' | 'cancelled';
  orderStatus: OrderStatus;
  itemCount: number;
  summaryTitle: string;
  subtotalInr: number;
  shippingInr: number;
  discountInr?: number;
  giftCardCode?: string;
  totalInr: number;
  createdAtIso: string;
}

export interface OrderItemRecord {
  id: string;
  userId: string;
  orderId: string;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface GiftCardRecord {
  code: string;
  amountInr: number;
  balanceInr: number;
  recipientName: string;
  recipientEmail: string;
  message: string;
  active: boolean;
  updatedAtIso?: string;
}

export interface PopupConfig {
  enabled: boolean;
  title: string;
  message: string;
  promoCode: string;
  ctaLabel: string;
  ctaRoute: 'home' | 'gift-cards' | 'about' | 'contact';
  imageUrl?: string;
}

export interface SeoConfig {
  metaTitle: string;
  metaDescription: string;
  announcementText: string;
  contactEmail: string;
  contactPhone: string;
  storeAddress: string;
  heroImageUrl?: string;
}

export interface PagesContentConfig {
  aboutHeadline: string;
  aboutStory: string;
  aboutMission: string;
  privacyIntro: string;
  cookiesIntro: string;
}

export type InquiryStatus = 'new' | 'read' | 'resolved';

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: InquiryStatus;
  createdAtIso: string;
}

export interface HerbProfile {
  name: string;
  botanicalName: string;
  role: string;
  benefit: string;
}

export interface CustomerReview {
  id: string;
  author: string;
  city: string;
  productName: string;
  quote: string;
  outcome: string;
}

export interface AdminEmailRecord {
  email: string;
  label: string;
  addedBy: string;
  addedAtIso: string;
}

export interface MediaAssetRecord {
  id: string;
  name: string;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  uploadedBy: string;
  createdAtIso: string;
}

export interface ProductReviewRecord {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  photoDataUrl: string;
  createdAtIso: string;
}



