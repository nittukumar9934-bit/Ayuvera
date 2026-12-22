import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import {
  calculateShipping,
  DEFAULT_PAGES_CONTENT,
  DEFAULT_POPUP_CONFIG,
  getCategoryLabel,
  getProductById,
  PRODUCTS,
} from '../data/products';
import { DEFAULT_SEO } from './seo';
import {
  AdminEmailRecord,
  CartItem,
  ContactInquiry,
  GiftCardRecord,
  InquiryStatus,
  MediaAssetRecord,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PagesContentConfig,
  PopupConfig,
  Product,
  ProductReviewRecord,
  ProductVariant,
  SeoConfig,
  ShippingAddress,
  UserProfile,
} from '../types/store';
import { db, handleFirestoreError, OperationType } from './firebase';
import { compressImageFile, extractMediaId, isMediaUrl } from './imageUpload';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  generateOrderNumber,
  normalizeGiftCardCode,
  sanitizeText,
  SCHEMA_LIMITS,
} from './validation';

function cartItemDocId(productId: string, variantId: string): string {
  return `${productId}__${variantId}`;
}

export function isBootstrappedAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isBootstrappedAdmin(user)) return true;
  if (user.email) {
    try {
      const emailSnap = await getDoc(doc(db, 'adminEmails', user.email.trim().toLowerCase()));
      if (emailSnap.exists()) return true;
    } catch {
      // Fall through to legacy uid check
    }
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function toCartItem(raw: Record<string, unknown>, id: string): CartItem {
  const productId = String(raw.productId || '');
  const product = getProductById(productId);
  return {
    id,
    productId,
    variantId: String(raw.variantId || ''),
    productName: String(raw.productName || product?.name || 'Ayurvedic Product'),
    variantLabel: String(raw.variantLabel || ''),
    unitPriceInr: Number(raw.unitPriceInr || 0),
    mrpInr: Number(raw.mrpInr || 0),
    quantity: Math.max(1, Math.min(SCHEMA_LIMITS.quantityMax, Number(raw.quantity || 1))),
    imageUrl: product?.imageUrl || '',
    imagePosition: product?.imagePosition,
  };
}

function parseOrderDoc(id: string, data: Record<string, unknown>): OrderRecord {
  const createdAtVal = data.createdAt;
  const createdAtIso =
    createdAtVal instanceof Timestamp
      ? createdAtVal.toDate().toISOString()
      : new Date().toISOString();
  return {
    id,
    orderNumber: String(data.orderNumber || id),
    userId: String(data.userId || ''),
    customerEmail: String(data.customerEmail || ''),
    customerName: String(data.customerName || ''),
    phone: String(data.phone || ''),
    addressLine1: String(data.addressLine1 || ''),
    addressLine2: data.addressLine2 ? String(data.addressLine2) : '',
    city: String(data.city || ''),
    state: String(data.state || ''),
    postalCode: String(data.postalCode || ''),
    deliveryNotes: data.deliveryNotes ? String(data.deliveryNotes) : '',
    paymentMethod: 'COD',
    paymentStatus: data.paymentStatus === 'cancelled' ? 'cancelled' : 'pending_cod',
    orderStatus: (data.orderStatus || 'confirmed') as OrderStatus,
    itemCount: Number(data.itemCount || 0),
    summaryTitle: String(data.summaryTitle || ''),
    subtotalInr: Number(data.subtotalInr || 0),
    shippingInr: Number(data.shippingInr || 0),
    discountInr: Number(data.discountInr || 0),
    giftCardCode: data.giftCardCode ? String(data.giftCardCode) : '',
    totalInr: Number(data.totalInr || 0),
    createdAtIso,
  };
}

function parseProductDoc(id: string, data: Record<string, unknown>): Product {
  const category = (data.category || 'oils') as Product['category'];
  const rawVariants = Array.isArray(data.variants) ? data.variants : [];
  const variants: ProductVariant[] = rawVariants
    .slice(0, 8)
    .map((v, idx) => {
      const rec = v as Record<string, unknown>;
      return {
        id: String(rec.id || `var-${idx + 1}`),
        label: String(rec.label || 'Standard Pack'),
        priceInr: Number(rec.priceInr || 199),
        mrpInr: Number(rec.mrpInr || rec.priceInr || 199),
        inStock: rec.inStock !== false,
      };
    });

  return {
    id,
    slug: String(data.slug || id),
    name: String(data.name || 'Ayurvedic Product'),
    subtitle: String(data.subtitle || ''),
    category,
    categoryLabel: String(data.categoryLabel || getCategoryLabel(category)),
    imageUrl: String(data.imageUrl || PRODUCTS[0].imageUrl),
    imagePosition: data.imagePosition ? String(data.imagePosition) : 'center center',
    shortNote: String(data.shortNote || ''),
    description: String(data.description || ''),
    keyHerbs: Array.isArray(data.keyHerbs) ? data.keyHerbs.map((h) => String(h)).slice(0, 15) : [],
    howToUse: String(data.howToUse || ''),
    originNote: String(data.originNote || ''),
    rating: Number(data.rating || 4.8),
    reviewCount: Number(data.reviewCount || 0),
    tag: data.tag ? String(data.tag) : undefined,
    galleryImages: Array.isArray(data.galleryImages)
      ? data.galleryImages
          .map((u) => String(u).trim())
          .filter(Boolean)
          .slice(0, 7)
      : [],
    variants: variants.length > 0 ? variants : [{ id: 'std', label: 'Standard', priceInr: 299, mrpInr: 499, inStock: true }],
  };
}

// ---------------------------------------------------------------------------
// Public Storefront Reads (Products & SiteConfig)
// ---------------------------------------------------------------------------
export async function fetchStoreProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs.map((d) => parseProductDoc(d.id, d.data() as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function fetchSitePopupConfig(): Promise<PopupConfig> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'popup'));
    if (!snap.exists()) return DEFAULT_POPUP_CONFIG;
    const d = snap.data();
    return {
      enabled: Boolean(d.enabled),
      title: String(d.title || DEFAULT_POPUP_CONFIG.title),
      message: String(d.message || DEFAULT_POPUP_CONFIG.message),
      promoCode: String(d.promoCode || ''),
      ctaLabel: String(d.ctaLabel || DEFAULT_POPUP_CONFIG.ctaLabel),
      ctaRoute: (d.ctaRoute || 'home') as PopupConfig['ctaRoute'],
      imageUrl: d.imageUrl ? String(d.imageUrl) : '',
    };
  } catch {
    return DEFAULT_POPUP_CONFIG;
  }
}

export async function fetchSiteSeoConfig(): Promise<SeoConfig> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'seo'));
    if (!snap.exists()) return DEFAULT_SEO;
    const d = snap.data();
    return {
      metaTitle: String(d.metaTitle || DEFAULT_SEO.metaTitle),
      metaDescription: String(d.metaDescription || DEFAULT_SEO.metaDescription),
      announcementText: String(d.announcementText || DEFAULT_SEO.announcementText),
      contactEmail: String(d.contactEmail || DEFAULT_SEO.contactEmail),
      contactPhone: String(d.contactPhone || DEFAULT_SEO.contactPhone),
      storeAddress: String(d.storeAddress || DEFAULT_SEO.storeAddress),
      heroImageUrl: d.heroImageUrl ? String(d.heroImageUrl) : '',
    };
  } catch {
    return DEFAULT_SEO;
  }
}

export async function fetchPagesContentConfig(): Promise<PagesContentConfig> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'pages'));
    if (!snap.exists()) return DEFAULT_PAGES_CONTENT;
    const d = snap.data();
    return {
      aboutHeadline: String(d.aboutHeadline || DEFAULT_PAGES_CONTENT.aboutHeadline),
      aboutStory: String(d.aboutStory || DEFAULT_PAGES_CONTENT.aboutStory),
      aboutMission: String(d.aboutMission || DEFAULT_PAGES_CONTENT.aboutMission),
      privacyIntro: String(d.privacyIntro || DEFAULT_PAGES_CONTENT.privacyIntro),
      cookiesIntro: String(d.cookiesIntro || DEFAULT_PAGES_CONTENT.cookiesIntro),
    };
  } catch {
    return DEFAULT_PAGES_CONTENT;
  }
}

// ---------------------------------------------------------------------------
// Customer Profile & Persistent Cart
// ---------------------------------------------------------------------------
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      email: String(data.email || ''),
      displayName: String(data.displayName || ''),
      phone: String(data.phone || ''),
      addressLine1: String(data.addressLine1 || ''),
      addressLine2: data.addressLine2 ? String(data.addressLine2) : '',
      city: String(data.city || ''),
      state: String(data.state || ''),
      postalCode: String(data.postalCode || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserCart(uid: string): Promise<CartItem[]> {
  const path = `carts/${uid}/items`;
  try {
    const q = query(
      collection(db, 'carts', uid, 'items'),
      where('userId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => toCartItem(d.data() as Record<string, unknown>, d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCartItem(uid: string, item: CartItem): Promise<void> {
  const itemId = cartItemDocId(item.productId, item.variantId);
  const path = `carts/${uid}/items/${itemId}`;
  const clampedQty = Math.max(1, Math.min(SCHEMA_LIMITS.quantityMax, Math.round(item.quantity)));
  try {
    await setDoc(doc(db, 'carts', uid, 'items', itemId), {
      userId: uid,
      productId: sanitizeText(item.productId, 64),
      variantId: sanitizeText(item.variantId, 64),
      productName: sanitizeText(item.productName, SCHEMA_LIMITS.productNameMax),
      variantLabel: sanitizeText(item.variantLabel, SCHEMA_LIMITS.variantLabelMax),
      unitPriceInr: Number(item.unitPriceInr),
      mrpInr: Number(item.mrpInr),
      quantity: clampedQty,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeCartItem(uid: string, itemId: string): Promise<void> {
  const path = `carts/${uid}/items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'carts', uid, 'items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function mergeGuestCartToCloud(
  uid: string,
  guestItems: CartItem[]
): Promise<CartItem[]> {
  const cloudItems = await fetchUserCart(uid);
  if (guestItems.length === 0) return cloudItems;

  const merged = new Map<string, CartItem>();
  for (const item of cloudItems) {
    merged.set(item.id, item);
  }

  const batch = writeBatch(db);
  for (const guest of guestItems) {
    const id = cartItemDocId(guest.productId, guest.variantId);
    const existing = merged.get(id);
    const nextQty = Math.min(
      SCHEMA_LIMITS.quantityMax,
      (existing?.quantity || 0) + guest.quantity
    );
    const nextItem: CartItem = { ...guest, id, quantity: nextQty };
    merged.set(id, nextItem);
    batch.set(doc(db, 'carts', uid, 'items', id), {
      userId: uid,
      productId: sanitizeText(nextItem.productId, 64),
      variantId: sanitizeText(nextItem.variantId, 64),
      productName: sanitizeText(nextItem.productName, SCHEMA_LIMITS.productNameMax),
      variantLabel: sanitizeText(nextItem.variantLabel, SCHEMA_LIMITS.variantLabelMax),
      unitPriceInr: Number(nextItem.unitPriceInr),
      mrpInr: Number(nextItem.mrpInr),
      quantity: nextQty,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `carts/${uid}/items`);
  }

  return Array.from(merged.values());
}

// ---------------------------------------------------------------------------
// Gift Card Lookup (Exact Code Only for Buyers)
// ---------------------------------------------------------------------------
export async function lookupGiftCard(rawCode: string): Promise<GiftCardRecord | null> {
  const code = normalizeGiftCardCode(rawCode);
  if (code.length < SCHEMA_LIMITS.giftCardCodeMin) return null;
  const path = `giftCards/${code}`;
  try {
    const snap = await getDoc(doc(db, 'giftCards', code));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      code: String(d.code || code),
      amountInr: Number(d.amountInr || 0),
      balanceInr: Number(d.balanceInr || 0),
      recipientName: String(d.recipientName || ''),
      recipientEmail: String(d.recipientEmail || ''),
      message: String(d.message || ''),
      active: Boolean(d.active),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---------------------------------------------------------------------------
// Cash on Delivery Checkout (Atomic Batch + Optional Gift Card Deduction)
// ---------------------------------------------------------------------------
export async function placeCodOrder(params: {
  user: User | null;
  guestEmail?: string;
  items: CartItem[];
  address: ShippingAddress;
  saveAddress: boolean;
  existingProfile: UserProfile | null;
  appliedGiftCard?: GiftCardRecord | null;
}): Promise<OrderRecord> {
  const { user, guestEmail, items, address, saveAddress, existingProfile, appliedGiftCard } = params;
  const isVerifiedSignedIn = Boolean(user && user.emailVerified && user.email);
  if (items.length === 0) {
    throw new Error('Your shopping bag is empty.');
  }

  const orderUserId = isVerifiedSignedIn && user ? user.uid : 'guest';
  const rawGuestEmail = sanitizeText(guestEmail || '', SCHEMA_LIMITS.emailMax);
  const resolvedEmail =
    isVerifiedSignedIn && user?.email
      ? sanitizeText(user.email, SCHEMA_LIMITS.emailMax)
      : rawGuestEmail.length >= 5 && rawGuestEmail.includes('@')
        ? rawGuestEmail
        : '';

  const subtotalInr = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const shippingInr = calculateShipping(subtotalInr);
  const grossTotal = subtotalInr + shippingInr;
  const discountInr =
    isVerifiedSignedIn &&
    appliedGiftCard &&
    appliedGiftCard.active &&
    appliedGiftCard.balanceInr > 0
      ? Math.min(grossTotal, appliedGiftCard.balanceInr)
      : 0;
  const totalInr = Math.max(0, grossTotal - discountInr);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const firstItem = items[0];
  const summaryTitle = sanitizeText(
    items.length === 1
      ? `${firstItem.productName} (${firstItem.variantLabel})`
      : `${firstItem.productName} + ${items.length - 1} more item${items.length > 2 ? 's' : ''}`,
    SCHEMA_LIMITS.summaryTitleMax
  );

  const orderRef = doc(collection(db, 'orders'));
  const orderId = orderRef.id;
  const orderNumber = generateOrderNumber();

  const cleanName = sanitizeText(address.customerName, SCHEMA_LIMITS.nameMax);
  const cleanPhone = sanitizeText(address.phone, SCHEMA_LIMITS.phoneMax);
  const cleanLine1 = sanitizeText(address.addressLine1, SCHEMA_LIMITS.addressLine1Max);
  const cleanLine2 = sanitizeText(address.addressLine2 || '', SCHEMA_LIMITS.addressLine2Max);
  const cleanCity = sanitizeText(address.city, SCHEMA_LIMITS.cityMax);
  const cleanState = sanitizeText(address.state, SCHEMA_LIMITS.stateMax);
  const cleanPostal = address.postalCode.trim();
  const cleanNotes = sanitizeText(address.deliveryNotes || '', SCHEMA_LIMITS.deliveryNotesMax);

  const batch = writeBatch(db);

  batch.set(orderRef, {
    orderNumber,
    userId: orderUserId,
    customerEmail: resolvedEmail,
    customerName: cleanName,
    phone: cleanPhone,
    addressLine1: cleanLine1,
    addressLine2: cleanLine2,
    city: cleanCity,
    state: cleanState,
    postalCode: cleanPostal,
    deliveryNotes: cleanNotes,
    paymentMethod: 'COD',
    paymentStatus: 'pending_cod',
    orderStatus: 'confirmed',
    itemCount,
    summaryTitle,
    subtotalInr,
    shippingInr,
    discountInr,
    giftCardCode: isVerifiedSignedIn && appliedGiftCard && discountInr > 0 ? appliedGiftCard.code : '',
    totalInr,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (isVerifiedSignedIn && appliedGiftCard && discountInr > 0) {
    batch.update(doc(db, 'giftCards', appliedGiftCard.code), {
      balanceInr: Math.max(0, appliedGiftCard.balanceInr - discountInr),
      updatedAt: serverTimestamp(),
    });
  }

  for (const item of items) {
    const itemId = cartItemDocId(item.productId, item.variantId);
    batch.set(doc(db, 'orders', orderId, 'items', itemId), {
      userId: orderUserId,
      orderId,
      productId: sanitizeText(item.productId, 64),
      variantId: sanitizeText(item.variantId, 64),
      productName: sanitizeText(item.productName, SCHEMA_LIMITS.productNameMax),
      variantLabel: sanitizeText(item.variantLabel, SCHEMA_LIMITS.variantLabelMax),
      unitPriceInr: Number(item.unitPriceInr),
      quantity: Math.max(1, Math.min(SCHEMA_LIMITS.quantityMax, item.quantity)),
      lineTotalInr: Number(item.unitPriceInr) * item.quantity,
    });
    if (isVerifiedSignedIn && user) {
      batch.delete(doc(db, 'carts', user.uid, 'items', itemId));
    }
  }

  if (isVerifiedSignedIn && user && saveAddress && user.email) {
    const userRef = doc(db, 'users', user.uid);
    if (existingProfile) {
      batch.update(userRef, {
        displayName: cleanName,
        phone: cleanPhone,
        addressLine1: cleanLine1,
        addressLine2: cleanLine2,
        city: cleanCity,
        state: cleanState,
        postalCode: cleanPostal,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        uid: user.uid,
        email: sanitizeText(user.email, SCHEMA_LIMITS.emailMax),
        displayName: cleanName,
        phone: cleanPhone,
        addressLine1: cleanLine1,
        addressLine2: cleanLine2,
        city: cleanCity,
        state: cleanState,
        postalCode: cleanPostal,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  return {
    id: orderId,
    orderNumber,
    userId: orderUserId,
    customerEmail: resolvedEmail,
    customerName: cleanName,
    phone: cleanPhone,
    addressLine1: cleanLine1,
    addressLine2: cleanLine2,
    city: cleanCity,
    state: cleanState,
    postalCode: cleanPostal,
    deliveryNotes: cleanNotes,
    paymentMethod: 'COD',
    paymentStatus: 'pending_cod',
    orderStatus: 'confirmed',
    itemCount,
    summaryTitle,
    subtotalInr,
    shippingInr,
    discountInr,
    giftCardCode: isVerifiedSignedIn && appliedGiftCard && discountInr > 0 ? appliedGiftCard.code : '',
    totalInr,
    createdAtIso: new Date().toISOString(),
  };
}

export async function fetchUserOrders(uid: string): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseOrderDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(collection(db, 'orders'), where('userId', '==', uid), limit(25));
        const snap = await getDocs(fallbackQ);
        return snap.docs
          .map((d) => parseOrderDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      } catch (fallbackError) {
        handleFirestoreError(fallbackError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOrderItems(orderId: string, uid?: string): Promise<OrderItemRecord[]> {
  const path = `orders/${orderId}/items`;
  try {
    const q = uid
      ? query(collection(db, 'orders', orderId, 'items'), where('userId', '==', uid), limit(25))
      : query(collection(db, 'orders', orderId, 'items'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        orderId: String(data.orderId || orderId),
        productId: String(data.productId || ''),
        variantId: String(data.variantId || ''),
        productName: String(data.productName || ''),
        variantLabel: String(data.variantLabel || ''),
        unitPriceInr: Number(data.unitPriceInr || 0),
        quantity: Number(data.quantity || 1),
        lineTotalInr: Number(data.lineTotalInr || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function cancelConfirmedOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: 'cancelled',
      paymentStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Public Contact Inquiry Submission
// ---------------------------------------------------------------------------
export async function submitContactInquiry(input: {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}): Promise<void> {
  const ref = doc(collection(db, 'inquiries'));
  const path = `inquiries/${ref.id}`;
  try {
    await setDoc(ref, {
      name: sanitizeText(input.name, SCHEMA_LIMITS.nameMax),
      email: sanitizeText(input.email, SCHEMA_LIMITS.emailMax),
      phone: sanitizeText(input.phone || '', SCHEMA_LIMITS.phoneMax),
      subject: sanitizeText(input.subject, SCHEMA_LIMITS.inquirySubjectMax),
      message: input.message.trim().slice(0, SCHEMA_LIMITS.inquiryMessageMax),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin CRUD Operations (Strictly protected by isAdmin() in firestore.rules)
// ---------------------------------------------------------------------------
export async function adminSeedDefaultProducts(): Promise<void> {
  const batch = writeBatch(db);
  for (const product of PRODUCTS) {
    batch.set(doc(db, 'products', product.id), {
      slug: product.slug,
      name: product.name,
      subtitle: product.subtitle,
      category: product.category,
      categoryLabel: product.categoryLabel,
      imageUrl: product.imageUrl,
      imagePosition: product.imagePosition || 'center center',
      shortNote: product.shortNote,
      description: product.description,
      keyHerbs: product.keyHerbs.slice(0, 15),
      howToUse: product.howToUse,
      originNote: product.originNote,
      rating: product.rating,
      reviewCount: product.reviewCount,
      tag: product.tag || '',
      variants: product.variants.slice(0, 8),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function adminSaveProduct(product: Product): Promise<void> {
  const path = `products/${product.id}`;
  try {
    await setDoc(doc(db, 'products', product.id), {
      slug: sanitizeText(product.slug || product.id, 120),
      name: sanitizeText(product.name, SCHEMA_LIMITS.productNameMax),
      subtitle: sanitizeText(product.subtitle, 240),
      category: product.category,
      categoryLabel: sanitizeText(product.categoryLabel || getCategoryLabel(product.category), 60),
      imageUrl: sanitizeText(product.imageUrl, 500),
      imagePosition: sanitizeText(product.imagePosition || 'center center', 40),
      shortNote: sanitizeText(product.shortNote, 120),
      description: product.description.trim().slice(0, 8000),
      keyHerbs: product.keyHerbs.map((h) => sanitizeText(h, 60)).filter(Boolean).slice(0, 15),
      howToUse: product.howToUse.trim().slice(0, 4000),
      originNote: sanitizeText(product.originNote, 200),
      rating: Math.max(1, Math.min(5, Number(product.rating || 4.8))),
      reviewCount: Math.max(0, Math.round(Number(product.reviewCount || 0))),
      tag: sanitizeText(product.tag || '', 40),
      galleryImages: (product.galleryImages || [])
        .map((u) => sanitizeText(u, 500))
        .filter(Boolean)
        .slice(0, 7),
      variants: product.variants.slice(0, 8).map((v) => ({
        id: sanitizeText(v.id, 64),
        label: sanitizeText(v.label, SCHEMA_LIMITS.variantLabelMax),
        priceInr: Math.max(1, Number(v.priceInr)),
        mrpInr: Math.max(Number(v.priceInr), Number(v.mrpInr)),
        inStock: Boolean(v.inStock),
      })),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchAllOrders(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseOrderDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const snap = await getDocs(query(collection(db, 'orders'), limit(100)));
        return snap.docs
          .map((d) => parseOrderDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      } catch (e2) {
        handleFirestoreError(e2, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: status,
      paymentStatus: status === 'cancelled' ? 'cancelled' : 'pending_cod',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const itemsSnap = await getDocs(query(collection(db, 'orders', orderId, 'items'), limit(50)));
    const batch = writeBatch(db);
    for (const d of itemsSnap.docs) {
      batch.delete(d.ref);
    }
    batch.delete(doc(db, 'orders', orderId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchGiftCards(): Promise<GiftCardRecord[]> {
  const path = 'giftCards';
  try {
    const snap = await getDocs(query(collection(db, 'giftCards'), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        code: String(data.code || d.id),
        amountInr: Number(data.amountInr || 0),
        balanceInr: Number(data.balanceInr || 0),
        recipientName: String(data.recipientName || ''),
        recipientEmail: String(data.recipientEmail || ''),
        message: String(data.message || ''),
        active: Boolean(data.active),
        updatedAtIso:
          data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSaveGiftCard(card: GiftCardRecord, isNew: boolean): Promise<void> {
  const code = normalizeGiftCardCode(card.code);
  const path = `giftCards/${code}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'giftCards', code), {
        code,
        amountInr: Math.max(50, Math.round(card.amountInr)),
        balanceInr: Math.max(0, Math.round(card.balanceInr)),
        recipientName: sanitizeText(card.recipientName, SCHEMA_LIMITS.nameMax),
        recipientEmail: sanitizeText(card.recipientEmail, SCHEMA_LIMITS.emailMax),
        message: sanitizeText(card.message, 240),
        active: Boolean(card.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'giftCards', code), {
        balanceInr: Math.max(0, Math.round(card.balanceInr)),
        recipientName: sanitizeText(card.recipientName, SCHEMA_LIMITS.nameMax),
        recipientEmail: sanitizeText(card.recipientEmail, SCHEMA_LIMITS.emailMax),
        message: sanitizeText(card.message, 240),
        active: Boolean(card.active),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteGiftCard(code: string): Promise<void> {
  const normalized = normalizeGiftCardCode(code);
  const path = `giftCards/${normalized}`;
  try {
    await deleteDoc(doc(db, 'giftCards', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSavePopupConfig(config: PopupConfig): Promise<void> {
  const path = 'siteConfig/popup';
  try {
    await setDoc(doc(db, 'siteConfig', 'popup'), {
      enabled: Boolean(config.enabled),
      title: sanitizeText(config.title, SCHEMA_LIMITS.popupTitleMax),
      message: config.message.trim().slice(0, SCHEMA_LIMITS.popupMessageMax),
      promoCode: normalizeGiftCardCode(config.promoCode),
      ctaLabel: sanitizeText(config.ctaLabel, 60),
      ctaRoute: config.ctaRoute,
      imageUrl: sanitizeText(config.imageUrl || '', 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveSeoConfig(config: SeoConfig): Promise<void> {
  const path = 'siteConfig/seo';
  try {
    await setDoc(doc(db, 'siteConfig', 'seo'), {
      metaTitle: sanitizeText(config.metaTitle, SCHEMA_LIMITS.metaTitleMax),
      metaDescription: sanitizeText(config.metaDescription, SCHEMA_LIMITS.metaDescriptionMax),
      announcementText: sanitizeText(config.announcementText, 160),
      contactEmail: sanitizeText(config.contactEmail, SCHEMA_LIMITS.emailMax),
      contactPhone: sanitizeText(config.contactPhone, 30),
      storeAddress: sanitizeText(config.storeAddress, 240),
      heroImageUrl: sanitizeText(config.heroImageUrl || '', 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSavePagesContent(config: PagesContentConfig): Promise<void> {
  const path = 'siteConfig/pages';
  try {
    await setDoc(doc(db, 'siteConfig', 'pages'), {
      aboutHeadline: sanitizeText(config.aboutHeadline, 180),
      aboutStory: config.aboutStory.trim().slice(0, SCHEMA_LIMITS.pageBodyMax),
      aboutMission: config.aboutMission.trim().slice(0, SCHEMA_LIMITS.pageBodyMax),
      privacyIntro: config.privacyIntro.trim().slice(0, SCHEMA_LIMITS.pageBodyMax),
      cookiesIntro: config.cookiesIntro.trim().slice(0, SCHEMA_LIMITS.pageBodyMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminFetchInquiries(): Promise<ContactInquiry[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        email: String(data.email || ''),
        phone: String(data.phone || ''),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        status: (data.status || 'new') as InquiryStatus,
        createdAtIso:
          data.createdAt instanceof Timestamp
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const snap = await getDocs(query(collection(db, 'inquiries'), limit(100)));
        return snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name || ''),
              email: String(data.email || ''),
              phone: String(data.phone || ''),
              subject: String(data.subject || ''),
              message: String(data.message || ''),
              status: (data.status || 'new') as InquiryStatus,
              createdAtIso:
                data.createdAt instanceof Timestamp
                  ? data.createdAt.toDate().toISOString()
                  : new Date().toISOString(),
            };
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      } catch (e2) {
        handleFirestoreError(e2, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateInquiryStatus(id: string, status: InquiryStatus): Promise<void> {
  const path = `inquiries/${id}`;
  try {
    await updateDoc(doc(db, 'inquiries', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteInquiry(id: string): Promise<void> {
  const path = `inquiries/${id}`;
  try {
    await deleteDoc(doc(db, 'inquiries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Owner-Only Co-Admin Email Management
// ---------------------------------------------------------------------------
export async function adminFetchAdminEmails(): Promise<AdminEmailRecord[]> {
  const path = 'adminEmails';
  try {
    const snap = await getDocs(query(collection(db, 'adminEmails'), limit(50)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          email: String(data.email || d.id),
          label: String(data.label || ''),
          addedBy: String(data.addedBy || ''),
          addedAtIso:
            data.addedAt instanceof Timestamp
              ? data.addedAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminAddAdminEmail(params: {
  email: string;
  label: string;
  addedByEmail: string;
}): Promise<AdminEmailRecord> {
  const normalized = params.email.trim().toLowerCase();
  const cleanLabel = sanitizeText(params.label || '', 80);
  const path = `adminEmails/${normalized}`;
  try {
    await setDoc(doc(db, 'adminEmails', normalized), {
      email: normalized,
      label: cleanLabel,
      addedBy: params.addedByEmail,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    email: normalized,
    label: cleanLabel,
    addedBy: params.addedByEmail,
    addedAtIso: new Date().toISOString(),
  };
}

export async function adminDeleteAdminEmail(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const path = `adminEmails/${normalized}`;
  try {
    await deleteDoc(doc(db, 'adminEmails', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Media Library (Compressed Images Stored in Firestore /media/{mediaId})
// ---------------------------------------------------------------------------
const mediaDataCache = new Map<string, string>();
const mediaInflight = new Map<string, Promise<string | null>>();

export function getCachedMediaDataUrl(mediaId: string): string | null {
  const mem = mediaDataCache.get(mediaId);
  if (mem) return mem;
  try {
    const stored = window.localStorage.getItem(`ayuvera_media_${mediaId}`);
    if (stored) {
      mediaDataCache.set(mediaId, stored);
      return stored;
    }
  } catch {
    // Ignore storage quota errors
  }
  return null;
}

function cacheMediaDataUrl(mediaId: string, dataUrl: string): void {
  mediaDataCache.set(mediaId, dataUrl);
  try {
    window.localStorage.setItem(`ayuvera_media_${mediaId}`, dataUrl);
  } catch {
    // Ignore localStorage quota exceeded cleanly; in-memory cache still works
  }
}

export async function resolveMediaDataUrl(url: string): Promise<string | null> {
  if (!isMediaUrl(url)) return url;
  const mediaId = extractMediaId(url);
  if (!mediaId) return null;

  const cached = getCachedMediaDataUrl(mediaId);
  if (cached) return cached;

  const existing = mediaInflight.get(mediaId);
  if (existing) return existing;

  const promise = getDoc(doc(db, 'media', mediaId))
    .then((snap) => {
      if (!snap.exists()) return null;
      const dataUrl = String(snap.data().dataUrl || '');
      if (!dataUrl.startsWith('data:image/')) return null;
      cacheMediaDataUrl(mediaId, dataUrl);
      return dataUrl;
    })
    .catch(() => null)
    .finally(() => {
      mediaInflight.delete(mediaId);
    });

  mediaInflight.set(mediaId, promise);
  return promise;
}

export async function adminFetchMediaAssets(): Promise<MediaAssetRecord[]> {
  const path = 'media';
  try {
    const snap = await getDocs(query(collection(db, 'media'), limit(60)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const dataUrl = String(data.dataUrl || '');
        if (dataUrl) cacheMediaDataUrl(d.id, dataUrl);
        return {
          id: d.id,
          name: String(data.name || d.id),
          mimeType: (data.mimeType || 'image/webp') as MediaAssetRecord['mimeType'],
          dataUrl,
          width: Number(data.width || 0),
          height: Number(data.height || 0),
          sizeBytes: Number(data.sizeBytes || dataUrl.length),
          uploadedBy: String(data.uploadedBy || ''),
          createdAtIso:
            data.createdAt instanceof Timestamp
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      })
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUploadMediaAsset(params: {
  file: File;
  uploadedByEmail: string;
  maxDimension?: number;
}): Promise<MediaAssetRecord> {
  const compressed = await compressImageFile(params.file, params.maxDimension ?? 1000);
  const ref = doc(collection(db, 'media'));
  const path = `media/${ref.id}`;

  try {
    await setDoc(ref, {
      name: sanitizeText(compressed.name, 120) || 'image',
      mimeType: compressed.mimeType,
      dataUrl: compressed.dataUrl,
      width: compressed.width,
      height: compressed.height,
      sizeBytes: compressed.sizeBytes,
      uploadedBy: params.uploadedByEmail,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  cacheMediaDataUrl(ref.id, compressed.dataUrl);

  return {
    id: ref.id,
    name: sanitizeText(compressed.name, 120) || 'image',
    mimeType: compressed.mimeType,
    dataUrl: compressed.dataUrl,
    width: compressed.width,
    height: compressed.height,
    sizeBytes: compressed.sizeBytes,
    uploadedBy: params.uploadedByEmail,
    createdAtIso: new Date().toISOString(),
  };
}

export async function adminDeleteMediaAsset(mediaId: string): Promise<void> {
  const path = `media/${mediaId}`;
  try {
    await deleteDoc(doc(db, 'media', mediaId));
    mediaDataCache.delete(mediaId);
    try {
      window.localStorage.removeItem(`ayuvera_media_${mediaId}`);
    } catch {
      // Ignore
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Customer Product Reviews (Public Read, Verified Create, Owner/Admin Delete)
// ---------------------------------------------------------------------------
function parseReviewDoc(id: string, data: Record<string, unknown>): ProductReviewRecord {
  return {
    id,
    productId: String(data.productId || ''),
    productName: String(data.productName || 'Ayuvera Product'),
    productSlug: String(data.productSlug || data.productId || ''),
    userId: String(data.userId || ''),
    authorName: String(data.authorName || 'Customer'),
    rating: Math.max(1, Math.min(5, Math.round(Number(data.rating || 5)))),
    comment: String(data.comment || ''),
    photoDataUrl: String(data.photoDataUrl || ''),
    createdAtIso:
      data.createdAt instanceof Timestamp
        ? data.createdAt.toDate().toISOString()
        : new Date().toISOString(),
  };
}

export async function fetchProductReviews(productId: string): Promise<ProductReviewRecord[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', productId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => parseReviewDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch {
    return [];
  }
}

export async function fetchRecentReviews(maxItems = 6): Promise<ProductReviewRecord[]> {
  try {
    const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseReviewDoc(d.id, d.data() as Record<string, unknown>));
  } catch {
    try {
      const fallbackQ = query(collection(db, 'reviews'), limit(Math.max(12, maxItems)));
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => parseReviewDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
        .slice(0, maxItems);
    } catch {
      return [];
    }
  }
}

export async function submitProductReview(params: {
  user: User;
  product: Product;
  authorName: string;
  rating: number;
  comment: string;
  photoFile?: File | null;
}): Promise<ProductReviewRecord> {
  const { user, product, authorName, rating, comment, photoFile } = params;
  let photoDataUrl = '';
  if (photoFile) {
    const compressed = await compressImageFile(photoFile, 720);
    if (compressed.dataUrl.length > 275000) {
      throw new Error('Review photo is still too large after compression. Try a smaller photo.');
    }
    photoDataUrl = compressed.dataUrl;
  }

  const ref = doc(collection(db, 'reviews'));
  const path = `reviews/${ref.id}`;
  const cleanAuthor = sanitizeText(authorName || user.displayName || 'Customer', 80) || 'Customer';
  const cleanComment = comment.trim().slice(0, 1000);
  const clampedRating = Math.max(1, Math.min(5, Math.round(rating)));
  const productSlug = sanitizeText(product.slug || product.id, 120);

  try {
    await setDoc(ref, {
      productId: sanitizeText(product.id, 64),
      productName: sanitizeText(product.name, SCHEMA_LIMITS.productNameMax),
      productSlug,
      userId: user.uid,
      authorName: cleanAuthor,
      rating: clampedRating,
      comment: cleanComment,
      photoDataUrl,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: ref.id,
    productId: product.id,
    productName: product.name,
    productSlug,
    userId: user.uid,
    authorName: cleanAuthor,
    rating: clampedRating,
    comment: cleanComment,
    photoDataUrl,
    createdAtIso: new Date().toISOString(),
  };
}

export async function deleteProductReview(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}



