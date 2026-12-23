import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowRight, Banknote, ChevronDown, Leaf, ShieldCheck, Star, Truck, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { COOKIE_CONSENT_KEY, CookieConsent } from './components/CookieConsent';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { OrdersDrawer } from './components/OrdersDrawer';
import { PopupAnnouncement } from './components/PopupAnnouncement';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductImage } from './components/ProductImage';
import { ProductLandingPage } from './components/ProductLandingPage';
import {
  AboutPage,
  ContactPage,
  CookiesPolicyPage,
  GiftCardsPage,
  PrivacyPolicyPage,
} from './components/StorePages';
import {
  CATEGORY_OPTIONS,
  CUSTOMER_REVIEWS,
  DEFAULT_PAGES_CONTENT,
  DEFAULT_POPUP_CONFIG,
  FREE_SHIPPING_THRESHOLD_INR,
  formatInr,
  HERO_IMAGE_URL,
  PRODUCTS,
  SIGNATURE_HERBS,
} from './data/products';
import { auth } from './lib/firebase';
import { DEFAULT_SEO, usePageSeo } from './lib/seo';
import {
  checkIsAdmin,
  fetchPagesContentConfig,
  fetchRecentReviews,
  fetchSitePopupConfig,
  fetchSiteSeoConfig,
  fetchStoreProducts,
  fetchUserProfile,
  mergeGuestCartToCloud,
  removeCartItem,
  upsertCartItem,
} from './lib/storeService';
import {
  CartItem,
  PagesContentConfig,
  PopupConfig,
  Product,
  ProductCategory,
  ProductReviewRecord,
  ProductVariant,
  RouteKey,
  SeoConfig,
  UserProfile,
} from './types/store';

const GUEST_CART_KEY = 'ayuvera_guest_cart_v1';
const POPUP_DISMISSED_KEY = 'ayuvera_popup_dismissed_v1';

const FAQS = [
  {
    q: 'Do I need to sign in before placing an order?',
    a: 'No. Anyone can place a Cash on Delivery order directly as a guest by entering their delivery address and mobile number. Signing in with Google is optional and helps if you want to save addresses, view order history, or redeem gift cards.',
  },
  {
    q: 'Can I pay using UPI, debit card, or net banking?',
    a: 'No. At this time our checkout supports Cash on Delivery (COD) only. You pay the exact invoice amount in cash when your parcel arrives at your doorstep.',
  },
  {
    q: 'How do Gift Cards work with Cash on Delivery?',
    a: 'Enter your gift card code inside the Order Summary during checkout. Its available balance is subtracted immediately from your Cash on Delivery payable total.',
  },
  {
    q: 'How long does Cash on Delivery dispatch take?',
    a: 'Orders placed before 4:00 PM IST are packed at our Sarangpur facility in Madhya Pradesh the same business day. Standard delivery across India takes 3 to 6 working days.',
  },
];

function segmentToRouteState(segment: string): { route: RouteKey; productSlug: string | null } {
  const clean = segment.replace(/^\/+|\/+$/g, '');
  const lower = clean.toLowerCase();
  if (lower.startsWith('product/')) {
    const slug = clean.slice('product/'.length).replace(/\/+$/g, '').toLowerCase();
    if (slug) return { route: 'product', productSlug: slug };
  }
  if (lower === 'about') return { route: 'about', productSlug: null };
  if (lower === 'contact') return { route: 'contact', productSlug: null };
  if (lower === 'privacy-policy' || lower === 'privacy') return { route: 'privacy', productSlug: null };
  if (lower === 'cookies' || lower === 'cookie-policy') return { route: 'cookies', productSlug: null };
  if (lower === 'gift-cards' || lower === 'gifts') return { route: 'gift-cards', productSlug: null };
  if (lower === 'admin') return { route: 'admin', productSlug: null };
  return { route: 'home', productSlug: null };
}

function parseLocationState(): { route: RouteKey; productSlug: string | null } {
  // Support legacy #/route links without hijacking in-page anchors like #collection
  if (window.location.hash.startsWith('#/')) {
    return segmentToRouteState(window.location.hash.slice(2));
  }
  return segmentToRouteState(window.location.pathname);
}

function routeToPath(route: RouteKey, productSlug?: string | null): string {
  switch (route) {
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'privacy':
      return '/privacy-policy';
    case 'cookies':
      return '/cookies';
    case 'gift-cards':
      return '/gift-cards';
    case 'product':
      return productSlug ? `/product/${productSlug}` : '/';
    case 'admin':
      return '/admin';
    default:
      return '/';
  }
}

function readGuestCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function StorefrontApp() {
  const [initialLocation] = useState(() => parseLocationState());
  const [route, setRoute] = useState<RouteKey>(initialLocation.route);
  const [activeProductSlug, setActiveProductSlug] = useState<string | null>(initialLocation.productSlug);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [liveProducts, setLiveProducts] = useState<Product[]>(PRODUCTS);
  const [recentReviews, setRecentReviews] = useState<ProductReviewRecord[]>([]);
  const [reviewLightboxPhoto, setReviewLightboxPhoto] = useState<{ src: string; alt: string } | null>(null);
  const [seoConfig, setSeoConfig] = useState<SeoConfig>(DEFAULT_SEO);
  const [popupConfig, setPopupConfig] = useState<PopupConfig>(DEFAULT_POPUP_CONFIG);
  const [pagesConfig, setPagesConfig] = useState<PagesContentConfig>(DEFAULT_PAGES_CONTENT);

  const [cart, setCart] = useState<CartItem[]>(() => readGuestCart());
  const [activeCategory, setActiveCategory] = useState<ProductCategory>('all');
  const [selectedProduct, setSelectedProduct] = useState<{
    product: Product;
    variantId?: string;
  } | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersRefreshKey, setOrdersRefreshKey] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [toast, setToast] = useState<string | null>(null);

  const [popupOpen, setPopupOpen] = useState(false);
  const [previewPopupConfig, setPreviewPopupConfig] = useState<PopupConfig | null>(null);
  const [forceCookieBanner, setForceCookieBanner] = useState(false);

  const activeLandingProduct = useMemo(() => {
    if (route !== 'product' || !activeProductSlug) return null;
    return (
      liveProducts.find(
        (p) => (p.slug || p.id).toLowerCase() === activeProductSlug || p.id.toLowerCase() === activeProductSlug
      ) || null
    );
  }, [route, activeProductSlug, liveProducts]);

  const productSeo = useMemo(() => {
    if (!activeLandingProduct) return null;
    const plainDesc = (activeLandingProduct.subtitle || activeLandingProduct.description)
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      title: activeLandingProduct.name,
      description: plainDesc,
      slug: activeLandingProduct.slug || activeLandingProduct.id,
    };
  }, [activeLandingProduct]);

  // Sync dynamic SEO meta title, description, canonical, and OpenGraph per page
  usePageSeo(route, seoConfig, productSeo);

  const navigate = useCallback((next: RouteKey) => {
    setRoute(next);
    if (next !== 'product') setActiveProductSlug(null);
    const nextPath = routeToPath(next);
    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToProduct = useCallback((slug: string) => {
    const cleanSlug = slug.trim().toLowerCase();
    setRoute('product');
    setActiveProductSlug(cleanSlug);
    const nextPath = routeToPath('product', cleanSlug);
    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    // Clean up legacy #/route URLs in-place on first load
    if (window.location.hash.startsWith('#/')) {
      const legacy = segmentToRouteState(window.location.hash.slice(2));
      window.history.replaceState(null, '', routeToPath(legacy.route, legacy.productSlug));
      setRoute(legacy.route);
      setActiveProductSlug(legacy.productSlug);
    }
    const onPopState = () => {
      const next = parseLocationState();
      setRoute(next.route);
      setActiveProductSlug(next.productSlug);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const loadStoreConfig = useCallback(async () => {
    const [prods, seo, popup, pages, reviews] = await Promise.all([
      fetchStoreProducts(),
      fetchSiteSeoConfig(),
      fetchSitePopupConfig(),
      fetchPagesContentConfig(),
      fetchRecentReviews(6),
    ]);
    if (prods.length > 0) setLiveProducts(prods);
    else setLiveProducts(PRODUCTS);
    setSeoConfig(seo);
    setPopupConfig(popup);
    setPagesConfig(pages);
    setRecentReviews(reviews);
  }, []);

  useEffect(() => {
    loadStoreConfig();
  }, [loadStoreConfig]);

  // Display admin-configured pop-up after 10s dwell once per session on storefront
  useEffect(() => {
    if (!popupConfig.enabled || route === 'admin') return;
    try {
      if (window.sessionStorage.getItem(POPUP_DISMISSED_KEY)) return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      setPopupOpen(true);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [popupConfig.enabled, route]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setIsAdmin(false);
        setProfile(null);
        return;
      }

      checkIsAdmin(nextUser)
        .then((ok) => setIsAdmin(ok))
        .catch(() => setIsAdmin(false));

      try {
        const [loadedProfile, mergedCart] = await Promise.all([
          fetchUserProfile(nextUser.uid),
          mergeGuestCartToCloud(nextUser.uid, readGuestCart()),
        ]);
        setProfile(loadedProfile);
        setCart(mergedCart);
        window.localStorage.removeItem(GUEST_CART_KEY);
      } catch {
        // Keep local cart intact
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || user) return;
    try {
      window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage error
    }
  }, [authReady, user, cart]);

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'all') return liveProducts;
    return liveProducts.filter((p) => p.category === activeCategory);
  }, [activeCategory, liveProducts]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handleAddToCart = async (
    product: Product,
    variant: ProductVariant,
    quantityToAdd = 1
  ) => {
    if (!variant.inStock) {
      showToast('This pack is currently out of stock');
      return;
    }
    const id = `${product.id}__${variant.id}`;
    let updatedItem: CartItem | null = null;

    setCart((prev) => {
      const existing = prev.find((i) => i.id === id);
      if (existing) {
        const nextQty = Math.min(20, existing.quantity + quantityToAdd);
        updatedItem = { ...existing, quantity: nextQty };
        return prev.map((i) => (i.id === id ? updatedItem! : i));
      }
      updatedItem = {
        id,
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        variantLabel: variant.label,
        unitPriceInr: variant.priceInr,
        mrpInr: variant.mrpInr,
        quantity: Math.min(20, quantityToAdd),
        imageUrl: product.imageUrl,
        imagePosition: product.imagePosition,
      };
      return [...prev, updatedItem];
    });

    showToast(`Added ${product.name} to bag`);

    if (user && updatedItem) {
      try {
        await upsertCartItem(user.uid, updatedItem);
      } catch {
        // Optimistic cart kept
      }
    }
  };

  const handleUpdateQuantity = async (itemId: string, nextQty: number) => {
    if (nextQty <= 0) {
      await handleRemoveItem(itemId);
      return;
    }
    const clamped = Math.min(20, nextQty);
    let updatedItem: CartItem | null = null;
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          updatedItem = { ...item, quantity: clamped };
          return updatedItem;
        }
        return item;
      })
    );

    if (user && updatedItem) {
      try {
        await upsertCartItem(user.uid, updatedItem);
      } catch {
        // Keep UI
      }
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
    if (user) {
      try {
        await removeCartItem(user.uid, itemId);
      } catch {
        // Keep UI
      }
    }
  };

  const handleBuyNowCod = async (
    product: Product,
    variant: ProductVariant,
    quantity: number
  ) => {
    if (!variant.inStock) {
      showToast('This pack is currently out of stock');
      return;
    }
    await handleAddToCart(product, variant, quantity);
    setSelectedProduct(null);
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const handleOrderPlaced = () => {
    setCart([]);
    window.localStorage.removeItem(GUEST_CART_KEY);
    setOrdersRefreshKey((k) => k + 1);
    if (user) {
      fetchUserProfile(user.uid)
        .then((p) => {
          if (p) setProfile(p);
        })
        .catch(() => {});
    }
  };

  const handleResetCookies = () => {
    try {
      window.localStorage.removeItem(COOKIE_CONSENT_KEY);
    } catch {
      // Ignore
    }
    setForceCookieBanner(true);
  };

  const activePopup = previewPopupConfig || popupConfig;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1A211D]">
      <Navbar
        cartCount={cartCount}
        announcementText={seoConfig.announcementText}
        activeRoute={route}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrders={() => setOrdersOpen(true)}
      />

      <main className="flex-1">
        {route === 'about' && (
          <AboutPage pages={pagesConfig} seo={seoConfig} onNavigate={navigate} />
        )}

        {route === 'contact' && (
          <ContactPage seo={seoConfig} onNavigate={navigate} />
        )}

        {route === 'privacy' && (
          <PrivacyPolicyPage pages={pagesConfig} seo={seoConfig} onNavigate={navigate} />
        )}

        {route === 'cookies' && (
          <CookiesPolicyPage
            pages={pagesConfig}
            onResetCookies={handleResetCookies}
            onNavigate={navigate}
          />
        )}

        {route === 'gift-cards' && (
          <GiftCardsPage
            user={user}
            onAddToCart={handleAddToCart}
            onNavigate={navigate}
          />
        )}

        {route === 'product' && (
          <ProductLandingPage
            product={activeLandingProduct}
            user={user}
            isAdmin={isAdmin}
            onBack={navigate}
            onAddToCart={handleAddToCart}
            onBuyNowCod={handleBuyNowCod}
          />
        )}

        {route === 'admin' && (
          <AdminDashboard
            user={user}
            seoConfig={seoConfig}
            popupConfig={popupConfig}
            pagesConfig={pagesConfig}
            onNavigate={navigate}
            onOpenProductPage={navigateToProduct}
            onStoreDataChanged={loadStoreConfig}
            onPreviewPopup={(cfg) => {
              setPreviewPopupConfig(cfg);
              setPopupOpen(true);
            }}
          />
        )}

        {route === 'home' && (
          <>
            {/* Section 1: Editorial Hero */}
            <section className="relative w-full min-h-[540px] lg:min-h-[600px] flex items-center bg-[#182B23] overflow-hidden">
              <div className="absolute inset-0">
                <ProductImage
                  src={seoConfig.heroImageUrl || HERO_IMAGE_URL}
                  alt="Fresh Amla, Bhringraj leaves, hibiscus and stone mortar for Ayuvera herbal formulations"
                  objectPosition="78% center"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[#13251D]/95 via-[#13251D]/78 to-[#13251D]/20"
                  aria-hidden="true"
                />
              </div>

              <div className="relative z-10 max-w-7xl mx-auto w-full px-6 md:px-10 py-20 lg:py-24">
                <div className="max-w-xl">
                  <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#DCE5DF] mb-4">
                    Ayuvera Natural · Sarangpur, Madhya Pradesh
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[62px] font-medium leading-[1.06] text-[#FAF9F6] mb-5">
                    Classical Ayurveda for everyday hair and vitality.
                  </h1>
                  <p className="text-base text-[#E3EAE5] leading-relaxed mb-8 max-w-md">
                    Slow-infused herbal oils, gentle botanical cleansers, and daily root supplements crafted from in-house extracts. Pay only Cash on Delivery across India.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <a
                      href="#collection"
                      className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FAF9F6] text-[#1B3B2F] text-sm font-medium hover:bg-[#EAE7DF] transition-colors whitespace-nowrap"
                    >
                      <span>Shop Formulations</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => navigate('gift-cards')}
                      className="inline-flex items-center px-2 py-3 text-sm font-medium text-[#FAF9F6] hover:underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Explore Gift Cards
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-width 4-column Trust Row */}
            <section className="border-b border-[#E2DFD6] bg-white">
              <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2DFD6]">
                <div className="py-5 pr-4 lg:px-6 first:lg:pl-0 flex items-center gap-3">
                  <Leaf className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
                  <div>
                    <div className="text-sm font-medium text-[#1A211D]">In-House Extracts</div>
                    <div className="text-xs text-[#56605A]">Whole herbs, zero fillers</div>
                  </div>
                </div>
                <div className="py-5 pl-4 lg:px-6 flex items-center gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
                  <div>
                    <div className="text-sm font-medium text-[#1A211D]">No Mineral Oil or SLS</div>
                    <div className="text-xs text-[#56605A]">Gentle daily botanicals</div>
                  </div>
                </div>
                <div className="py-5 pr-4 lg:px-6 flex items-center gap-3">
                  <Banknote className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
                  <div>
                    <div className="text-sm font-medium text-[#1A211D]">Cash on Delivery Only</div>
                    <div className="text-xs text-[#56605A]">Pay cash at your doorstep</div>
                  </div>
                </div>
                <div className="py-5 pl-4 lg:px-6 last:lg:pr-0 flex items-center gap-3">
                  <Truck className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
                  <div>
                    <div className="text-sm font-medium text-[#1A211D]">
                      Free Shipping {formatInr(FREE_SHIPPING_THRESHOLD_INR)}+
                    </div>
                    <div className="text-xs text-[#56605A]">Pan-India courier dispatch</div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Featured Collection */}
            <section id="collection" className="max-w-7xl mx-auto px-6 md:px-10 py-16 lg:py-20">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div>
                  <p className="text-xs text-[#56605A] mb-2">Apothecary Catalogue</p>
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-medium text-[#1A211D] leading-tight">
                    Herbal Oils & Daily Supplements
                  </h2>
                </div>

                <div
                  className="flex flex-wrap items-center gap-1 p-1 bg-[#F2F0EA]"
                  role="tablist"
                  aria-label="Product categories"
                >
                  {CATEGORY_OPTIONS.map((option) => {
                    const active = activeCategory === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveCategory(option.id)}
                        className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-[#1A211D] shadow-sm'
                            : 'text-[#56605A] hover:text-[#1A211D]'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={handleAddToCart}
                    onOpenDetail={(prod, variantId) =>
                      setSelectedProduct({ product: prod, variantId })
                    }
                  />
                ))}
              </div>
            </section>

            {/* Section 3: In-House Ingredients & Philosophy */}
            <section id="ingredients" className="border-y border-[#E2DFD6] bg-white">
              <div className="max-w-7xl mx-auto px-6 md:px-10 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
                <div className="lg:col-span-5">
                  <p className="text-xs text-[#56605A] mb-2">Formulation Philosophy</p>
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-medium text-[#1A211D] leading-tight mb-5">
                    Traditional roots prepared in our own extraction room.
                  </h2>
                  <p className="text-sm sm:text-base text-[#56605A] leading-relaxed mb-5">
                    {pagesConfig.aboutStory}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('about')}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B3B2F] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>Read About Us</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="lg:col-span-7">
                  <ul className="divide-y divide-[#E2DFD6] border-t border-b border-[#E2DFD6]">
                    {SIGNATURE_HERBS.map((herb, idx) => (
                      <li
                        key={herb.name}
                        className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline"
                      >
                        <div className="sm:col-span-4">
                          <span className="font-mono text-xs text-[#56605A] mr-2.5">
                            0{idx + 1}
                          </span>
                          <span className="font-display text-2xl font-medium text-[#1A211D]">
                            {herb.name}
                          </span>
                          <span className="block text-xs italic text-[#56605A] pl-6">
                            {herb.botanicalName}
                          </span>
                        </div>
                        <div className="sm:col-span-8">
                          <div className="text-xs font-medium text-[#1B3B2F] mb-1">
                            {herb.role}
                          </div>
                          <p className="text-sm text-[#56605A] leading-relaxed">
                            {herb.benefit}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* Section 4: Reviews & FAQ */}
            <section className="max-w-7xl mx-auto px-6 md:px-10 py-16 lg:py-20">
              <div className="mb-12">
                <p className="text-xs text-[#56605A] mb-2">Verified Buyers</p>
                <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#1A211D]">
                  Notes from our customers
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 border-b border-[#E2DFD6]">
                {recentReviews.length > 0 &&
                  recentReviews.map((review) => (
                    <blockquote
                      key={review.id}
                      className="flex flex-col bg-white border border-[#E2DFD6] p-6"
                    >
                      <div className="flex items-center gap-0.5 mb-3">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= review.rating
                                ? 'fill-[#8A6D3B] text-[#8A6D3B]'
                                : 'text-[#D6D2C7]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-sm sm:text-base text-[#1A211D] leading-relaxed mb-4 line-clamp-5">
                        “{review.comment}”
                      </p>
                      {review.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setReviewLightboxPhoto({
                              src: review.photoDataUrl,
                              alt: `Review photo by ${review.authorName}`,
                            })
                          }
                          className="mb-4 self-start border border-[#E2DFD6] bg-white p-1 max-w-full overflow-hidden hover:border-[#1B3B2F] transition-colors cursor-pointer"
                        >
                          <img
                            src={review.photoDataUrl}
                            alt={`Review photo by ${review.authorName}`}
                            className="max-w-full max-h-48 w-auto h-auto object-contain block"
                          />
                        </button>
                      )}
                      <footer className="mt-auto text-xs text-[#56605A] space-y-1 pt-3 border-t border-[#E2DFD6]/70">
                        <div className="font-medium text-[#1A211D]">{review.authorName}</div>
                        <button
                          type="button"
                          onClick={() => navigateToProduct(review.productSlug || review.productId)}
                          className="text-[#1B3B2F] hover:underline cursor-pointer text-left"
                        >
                          {review.productName}
                        </button>
                      </footer>
                    </blockquote>
                  ))}

                {recentReviews.length < 3 &&
                  CUSTOMER_REVIEWS.slice(0, 3 - recentReviews.length).map((review) => (
                    <blockquote
                      key={review.id}
                      className="flex flex-col bg-white border border-[#E2DFD6] p-6"
                    >
                      <div className="flex items-center gap-0.5 mb-3">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className="w-3.5 h-3.5 fill-[#8A6D3B] text-[#8A6D3B]"
                          />
                        ))}
                      </div>
                      <p className="text-sm sm:text-base text-[#1A211D] leading-relaxed mb-5">
                        “{review.quote}”
                      </p>
                      <footer className="mt-auto text-xs text-[#56605A] space-y-0.5 pt-3 border-t border-[#E2DFD6]/70">
                        <div className="font-medium text-[#1A211D]">
                          {review.author} · {review.city}
                        </div>
                        <div>{review.productName}</div>
                        <div>{review.outcome}</div>
                      </footer>
                    </blockquote>
                  ))}
              </div>

              <div className="pt-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div className="lg:col-span-4">
                  <p className="text-xs text-[#56605A] mb-2">Ordering & COD</p>
                  <h2 className="font-display text-3xl font-medium text-[#1A211D] leading-tight">
                    Frequently asked questions
                  </h2>
                </div>
                <div className="lg:col-span-8 divide-y divide-[#E2DFD6] border-t border-b border-[#E2DFD6]">
                  {FAQS.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={faq.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                        >
                          <span className="text-sm sm:text-base font-medium text-[#1A211D]">
                            {faq.q}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#56605A] shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <p className="pb-5 text-sm text-[#56605A] leading-relaxed max-w-2xl">
                            {faq.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-[#182B23] text-[#DCE5DF] border-t border-[#182B23]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="font-display text-2xl font-semibold text-[#FAF9F6] mb-3 cursor-pointer"
            >
              Ayuvera Natural
            </button>
            <p className="text-sm text-[#C7D3CC] leading-relaxed max-w-xs">
              Authentic Ayurvedic hair oils, botanical cleansers, and daily wellness supplements crafted with in-house herbal extracts.
            </p>
            <p className="text-xs text-[#A7B6AD] mt-4">{seoConfig.storeAddress}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider uppercase text-[#FAF9F6] mb-4">
              Shop
            </h3>
            <ul className="space-y-2.5 text-sm text-[#C7D3CC]">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('oils');
                    navigate('home');
                    window.setTimeout(() => {
                      document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Herbal Oils
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('supplements');
                    navigate('home');
                    window.setTimeout(() => {
                      document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Daily Supplements
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('gift-cards')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Gift Cards
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setOrdersOpen(true)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Track Orders
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider uppercase text-[#FAF9F6] mb-4">
              Company
            </h3>
            <ul className="space-y-2.5 text-sm text-[#C7D3CC]">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('about')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('contact')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Contact Us
                </button>
              </li>
              <li>
                <a
                  href={`mailto:${seoConfig.contactEmail}`}
                  className="hover:text-white transition-colors"
                >
                  {seoConfig.contactEmail}
                </a>
              </li>
              <li className="tabular-nums">{seoConfig.contactPhone}</li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider uppercase text-[#FAF9F6] mb-4">
              Policies
            </h3>
            <ul className="space-y-2.5 text-sm text-[#C7D3CC]">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('privacy')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('cookies')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Cookies Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={handleResetCookies}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Cookie Preferences
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-6 md:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#A7B6AD]">
            <span>© {new Date().getFullYear()} Ayuvera Natural. All rights reserved.</span>
            <span>No Sign-In Required · Cash on Delivery Only</span>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct?.product || null}
        initialVariantId={selectedProduct?.variantId}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNowCod={handleBuyNowCod}
        onOpenFullPage={navigateToProduct}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        user={user}
        profile={profile}
        onClose={() => setCheckoutOpen(false)}
        onOrderPlaced={handleOrderPlaced}
        onOpenOrders={() => setOrdersOpen(true)}
      />

      <OrdersDrawer
        open={ordersOpen}
        user={user}
        ordersRefreshKey={ordersRefreshKey}
        onClose={() => setOrdersOpen(false)}
        onOpenAdmin={() => navigate('admin')}
      />

      <PopupAnnouncement
        config={activePopup}
        open={popupOpen}
        onClose={() => {
          setPopupOpen(false);
          setPreviewPopupConfig(null);
          try {
            if (!previewPopupConfig) {
              window.sessionStorage.setItem(POPUP_DISMISSED_KEY, '1');
            }
          } catch {
            // Ignore
          }
        }}
        onNavigate={navigate}
      />

      <CookieConsent
        onNavigate={navigate}
        forceShow={forceCookieBanner}
        onDismiss={() => setForceCookieBanner(false)}
      />

      {reviewLightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          onClick={() => setReviewLightboxPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setReviewLightboxPhoto(null)}
            aria-label="Close review photo"
            className="absolute top-4 right-4 w-10 h-10 bg-white/95 text-[#1A211D] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={reviewLightboxPhoto.src}
            alt={reviewLightboxPhoto.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[82vh] object-contain bg-white"
          />
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-[#1B3B2F] text-[#FAF9F6] px-5 py-3 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
