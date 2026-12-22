import { type User } from 'firebase/auth';
import { ArrowLeft, Banknote, Leaf, Minus, Plus, Share2, ShieldCheck, Star, Truck, Check } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FREE_SHIPPING_THRESHOLD_INR, formatInr } from '../data/products';
import { Product, ProductReviewRecord, ProductVariant, RouteKey } from '../types/store';
import { ProductImageSlider } from './ProductImageSlider';
import { ProductReviewsSection } from './ProductReviewsSection';
import { RichDescription } from './RichText';

interface ProductLandingPageProps {
  product: Product | null;
  user: User | null;
  isAdmin?: boolean;
  onBack: (route: RouteKey) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onBuyNowCod: (product: Product, variant: ProductVariant, quantity: number) => void;
}

export function ProductLandingPage({
  product,
  user,
  isAdmin = false,
  onBack,
  onAddToCart,
  onBuyNowCod,
}: ProductLandingPageProps) {
  const [variantId, setVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);
  const [liveReviews, setLiveReviews] = useState<ProductReviewRecord[]>([]);

  useEffect(() => {
    if (product) {
      setVariantId(product.variants[0]?.id || '');
      setQuantity(1);
      setLiveReviews([]);
    }
  }, [product]);

  const handleReviewsUpdated = useCallback((list: ProductReviewRecord[]) => {
    setLiveReviews(list);
  }, []);

  const sliderImages = useMemo(
    () => (product ? [product.imageUrl, ...(product.galleryImages || [])] : []),
    [product]
  );

  if (!product) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <Leaf className="w-8 h-8 text-[#1B3B2F]/60 mx-auto mb-4" strokeWidth={1.5} />
        <h1 className="font-display text-4xl text-[#1A211D] mb-3">Product Not Found</h1>
        <p className="text-sm text-[#56605A] leading-relaxed mb-6">
          This formulation may have been removed or its link changed. Browse our active Ayurvedic catalog below.
        </p>
        <button
          type="button"
          onClick={() => onBack('home')}
          className="px-6 py-3 bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] cursor-pointer"
        >
          Back to Storefront
        </button>
      </div>
    );
  }

  const selectedVariant =
    product.variants.find((v) => v.id === variantId) || product.variants[0];
  const savings = Math.max(0, selectedVariant.mrpInr - selectedVariant.priceInr);
  const discountPct =
    selectedVariant.mrpInr > 0
      ? Math.round((savings / selectedVariant.mrpInr) * 100)
      : 0;
  const isOutOfStock = !selectedVariant.inStock;
  const totalPrice = selectedVariant.priceInr * quantity;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div className="bg-[#FAF9F6] pb-28">
      {/* Breadcrumb bar */}
      <div className="max-w-7xl mx-auto px-6 md:px-10 pt-6 pb-4 flex items-center justify-between gap-4 border-b border-[#E2DFD6]/70">
        <button
          type="button"
          onClick={() => onBack('home')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#56605A] hover:text-[#1A211D] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Store</span>
          <span aria-hidden="true" className="hidden sm:inline">/</span>
          <span className="hidden sm:inline text-[#1A211D]">{product.name}</span>
        </button>

        <button
          type="button"
          onClick={handleCopyShareLink}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B3B2F] hover:underline cursor-pointer"
        >
          {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>{copiedLink ? 'Link Copied' : 'Share Link'}</span>
        </button>
      </div>

      {/* Main Ad Hero Section */}
      <section className="max-w-7xl mx-auto px-6 md:px-10 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Product Image Slider (5s auto + full gallery) */}
        <div className="lg:col-span-6">
          <ProductImageSlider
            images={sliderImages}
            alt={product.name}
            objectPosition={product.imagePosition}
            badge={isOutOfStock ? 'Out of Stock' : product.tag}
            badgeTone={isOutOfStock ? 'danger' : 'default'}
            intervalMs={5000}
            aspectClassName="aspect-[4/3] lg:aspect-square"
            showThumbnails
          />
        </div>

        {/* Right: Purchase & COD Conversion Module */}
        <div className="lg:col-span-6 lg:sticky lg:top-24">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#56605A] mb-3">
            <span>{product.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums text-[#1A211D] font-medium">
              <Star className="w-3.5 h-3.5 fill-[#8A6D3B] text-[#8A6D3B]" />
              {(liveReviews.length > 0
                ? liveReviews.reduce((s, r) => s + r.rating, 0) / liveReviews.length
                : product.rating
              ).toFixed(1)}
            </span>
            <span className="tabular-nums">
              ({liveReviews.length > 0 ? liveReviews.length : product.reviewCount} verified reviews)
            </span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#1A211D] leading-[1.08]">
            {product.name}
          </h1>

          {product.subtitle && (
            <p className="text-base text-[#56605A] leading-relaxed mt-3">
              {product.subtitle}
            </p>
          )}

          {/* Price row */}
          <div className="flex flex-wrap items-baseline gap-3 mt-6 pt-6 border-t border-[#E2DFD6] tabular-nums">
            <span className="text-3xl font-semibold text-[#1A211D]">
              {formatInr(selectedVariant.priceInr)}
            </span>
            {savings > 0 && (
              <>
                <span className="text-sm text-[#56605A] line-through">
                  MRP {formatInr(selectedVariant.mrpInr)}
                </span>
                <span className="text-xs font-semibold text-[#1B3B2F]">
                  Save {formatInr(savings)} ({discountPct}% off)
                </span>
              </>
            )}
          </div>
          <p className="text-xs text-[#56605A] mt-1">
            Inclusive of all taxes · Pay cash at your doorstep
          </p>

          {/* Pack Selector */}
          <div className="mt-6">
            <span className="block text-xs font-semibold text-[#1A211D] mb-2.5">
              Choose Pack Size
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {product.variants.map((variant) => {
                const active = variant.id === selectedVariant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setVariantId(variant.id)}
                    className={`px-4 py-3 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1B3B2F] bg-[#EBF0ED] text-[#1A211D]'
                        : 'border-[#E2DFD6] bg-white text-[#56605A] hover:border-[#1B3B2F]/50'
                    }`}
                  >
                    <div className="text-sm font-medium text-[#1A211D]">{variant.label}</div>
                    <div className="flex items-center justify-between gap-2 text-xs mt-0.5">
                      <span className="tabular-nums text-[#56605A]">
                        {formatInr(variant.priceInr)}
                      </span>
                      {!variant.inStock && (
                        <span className="text-[#7F1D1D] font-medium">Out of Stock</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Primary COD Actions */}
          <div className="mt-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-[#E2DFD6] bg-white h-12">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-11 h-full flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="w-11 h-full flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => {
                  if (!isOutOfStock) onAddToCart(product, selectedVariant, quantity);
                }}
                className="flex-1 h-12 px-5 text-sm font-medium border border-[#1B3B2F] bg-white text-[#1B3B2F] hover:bg-[#EBF0ED] disabled:border-[#E2DFD6] disabled:text-[#56605A] disabled:bg-[#F2F0EA] disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isOutOfStock ? 'Out of Stock' : 'Add to Bag'}
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                if (!isOutOfStock) onBuyNowCod(product, selectedVariant, quantity);
              }}
              className="w-full h-13 px-6 bg-[#1B3B2F] text-[#FAF9F6] text-sm sm:text-base font-medium hover:bg-[#142D24] disabled:bg-[#E2DFD6] disabled:text-[#56605A] disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 transition-colors cursor-pointer tabular-nums"
            >
              <Banknote className="w-4 h-4 shrink-0" />
              <span>
                {isOutOfStock
                  ? 'Currently Out of Stock'
                  : `Order with Cash on Delivery — ${formatInr(totalPrice)}`}
              </span>
            </button>
          </div>

          {/* Trust notes */}
          <div className="mt-6 pt-5 border-t border-[#E2DFD6] space-y-2.5 text-xs sm:text-sm text-[#56605A]">
            <div className="flex items-center gap-2.5">
              <Banknote className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
              <span>Cash on Delivery only · No sign-in required to place your order</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
              <span>Free shipping on orders above {formatInr(FREE_SHIPPING_THRESHOLD_INR)} across India</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
              <span>{product.originNote || 'Small-batch crafted in Sarangpur, Madhya Pradesh'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Rich Advertisement Description Section */}
      <section className="border-y border-[#E2DFD6] bg-white">
        <div className="max-w-5xl mx-auto px-6 md:px-10 py-14 lg:py-20 space-y-12">
          <div>
            <p className="text-xs text-[#56605A] mb-2">About This Formulation</p>
            <RichDescription
              content={product.description}
              className="text-base text-[#36403B] leading-relaxed"
            />
          </div>

          {(product.keyHerbs.length > 0 || product.howToUse) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-10 border-t border-[#E2DFD6]">
              {product.keyHerbs.length > 0 && (
                <div>
                  <h2 className="font-display text-2xl text-[#1A211D] mb-2">Key Botanicals</h2>
                  <p className="text-sm text-[#56605A] leading-relaxed">
                    {product.keyHerbs.join(' · ')}
                  </p>
                </div>
              )}
              {product.howToUse && (
                <div>
                  <h2 className="font-display text-2xl text-[#1A211D] mb-2">How to Use</h2>
                  <RichDescription
                    content={product.howToUse}
                    className="text-sm text-[#56605A] leading-relaxed"
                  />
                </div>
              )}
            </div>
          )}

          {/* Secondary COD CTA Band */}
          <div className="pt-10 border-t border-[#E2DFD6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl text-[#1A211D]">
                Ready to try {product.name}?
              </h2>
              <p className="text-xs sm:text-sm text-[#56605A] mt-1">
                Zero advance payment required. Pay cash only when it arrives.
              </p>
            </div>
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                if (!isOutOfStock) onBuyNowCod(product, selectedVariant, quantity);
              }}
              className="px-7 py-3.5 bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] disabled:bg-[#E2DFD6] disabled:text-[#56605A] disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              {isOutOfStock
                ? 'Out of Stock'
                : `Order COD — ${formatInr(totalPrice)}`}
            </button>
          </div>
        </div>
      </section>

      {/* Customer Reviews with Photo Upload */}
      <ProductReviewsSection
        product={product}
        user={user}
        isAdmin={isAdmin}
        onReviewsUpdated={handleReviewsUpdated}
      />

      {/* Static Fixed Cash on Delivery Bar (Visible on both desktop & mobile while scrolling) */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-[#E2DFD6] shadow-[0_-8px_24px_-12px_rgba(27,59,47,0.18)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-3 flex items-center justify-between gap-3 sm:gap-6">
          <div className="min-w-0">
            <div className="hidden sm:block text-sm font-medium text-[#1A211D] truncate">
              {product.name}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#56605A] tabular-nums">
              <span className="truncate">{selectedVariant.label}</span>
              <span aria-hidden="true">·</span>
              <span className="text-sm sm:text-base font-semibold text-[#1A211D]">
                {formatInr(totalPrice)}
              </span>
              {savings > 0 && (
                <span className="hidden md:inline text-xs font-medium text-[#1B3B2F]">
                  Save {formatInr(savings * quantity)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:inline-flex items-center border border-[#E2DFD6] bg-[#FAF9F6] h-11">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-9 h-full flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-8 text-center text-sm font-medium tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase quantity"
                className="w-9 h-full flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                if (!isOutOfStock) onBuyNowCod(product, selectedVariant, quantity);
              }}
              className="h-11 px-5 sm:px-7 bg-[#1B3B2F] text-[#FAF9F6] text-xs sm:text-sm font-medium hover:bg-[#142D24] disabled:bg-[#E2DFD6] disabled:text-[#56605A] disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer tabular-nums transition-colors"
            >
              <Banknote className="w-4 h-4 shrink-0 hidden sm:block" />
              <span>
                {isOutOfStock
                  ? 'Out of Stock'
                  : `Order Cash on Delivery — ${formatInr(totalPrice)}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
