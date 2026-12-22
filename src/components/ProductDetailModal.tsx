import { Banknote, ExternalLink, Minus, Plus, ShieldCheck, Star, Truck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FREE_SHIPPING_THRESHOLD_INR, formatInr } from '../data/products';
import { Product, ProductVariant } from '../types/store';
import { ProductImageSlider } from './ProductImageSlider';
import { RichDescription } from './RichText';

interface ProductDetailModalProps {
  product: Product | null;
  initialVariantId?: string;
  onClose: () => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onBuyNowCod: (product: Product, variant: ProductVariant, quantity: number) => void;
  onOpenFullPage?: (slug: string) => void;
}

export function ProductDetailModal({
  product,
  initialVariantId,
  onClose,
  onAddToCart,
  onBuyNowCod,
  onOpenFullPage,
}: ProductDetailModalProps) {
  const [variantId, setVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) {
      setVariantId(initialVariantId || product.variants[0].id);
      setQuantity(1);
    }
  }, [product, initialVariantId]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  const sliderImages = useMemo(
    () => (product ? [product.imageUrl, ...(product.galleryImages || [])] : []),
    [product]
  );

  if (!product) return null;

  const selectedVariant =
    product.variants.find((v) => v.id === variantId) || product.variants[0];
  const savings = selectedVariant.mrpInr - selectedVariant.priceInr;
  const isOutOfStock = !selectedVariant.inStock;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative bg-[#FAF9F6] w-full max-w-4xl border border-[#E2DFD6] shadow-2xl overflow-hidden my-auto max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-10 h-10 bg-[#FAF9F6]/90 border border-[#E2DFD6] flex items-center justify-center text-[#1A211D] hover:bg-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 items-stretch">
          {/* Image Slider */}
          <div className="p-4 bg-[#FAF9F6] flex flex-col justify-center">
            <ProductImageSlider
              images={sliderImages}
              alt={product.name}
              objectPosition={product.imagePosition}
              badge={isOutOfStock ? 'Out of Stock' : product.tag}
              badgeTone={isOutOfStock ? 'danger' : 'default'}
              intervalMs={5000}
              aspectClassName="aspect-[4/3] md:aspect-square"
              showThumbnails
            />
          </div>

          {/* Contiguous Purchase Module */}
          <div className="p-6 md:p-8 flex flex-col">
            <div className="flex items-center gap-2 text-xs text-[#56605A] mb-2">
              <span>{product.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums text-[#1A211D]">
                <Star className="w-3.5 h-3.5 fill-[#8A6D3B] text-[#8A6D3B]" />
                {product.rating.toFixed(1)}
              </span>
              <span className="tabular-nums">({product.reviewCount} reviews)</span>
            </div>

            <h2
              id="pdp-title"
              className="font-display text-3xl md:text-4xl font-medium text-[#1A211D] leading-tight"
            >
              {product.name}
            </h2>
            <p className="text-sm text-[#56605A] mt-2 leading-relaxed">
              {product.subtitle}
            </p>

            {/* Price */}
            <div className="flex items-baseline gap-3 mt-5 tabular-nums">
              <span className="text-2xl font-semibold text-[#1A211D]">
                {formatInr(selectedVariant.priceInr)}
              </span>
              <span className="text-sm text-[#56605A] line-through">
                MRP {formatInr(selectedVariant.mrpInr)}
              </span>
              <span className="text-xs font-medium text-[#1B3B2F]">
                Save {formatInr(savings)}
              </span>
            </div>
            <p className="text-xs text-[#56605A] mt-1">Inclusive of all taxes</p>

            {/* Variant */}
            <div className="mt-5">
              <span className="block text-xs font-medium text-[#1A211D] mb-2">
                Select Pack Size
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {product.variants.map((variant) => {
                  const active = variant.id === selectedVariant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setVariantId(variant.id)}
                      className={`px-3 py-2.5 text-left border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1B3B2F] bg-[#EBF0ED] text-[#1A211D]'
                          : 'border-[#E2DFD6] bg-white text-[#56605A] hover:border-[#1B3B2F]/40'
                      }`}
                    >
                      <div className="text-xs font-medium text-[#1A211D]">{variant.label}</div>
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

            {/* Quantity & Actions */}
            <div className="mt-5 flex items-center gap-3">
              <div className="inline-flex items-center border border-[#E2DFD6] bg-white h-11">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-full flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-9 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-full flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => {
                  if (isOutOfStock) return;
                  onAddToCart(product, selectedVariant, quantity);
                  onClose();
                }}
                className="flex-1 h-11 px-4 text-sm font-medium border border-[#1B3B2F] text-[#1B3B2F] hover:bg-[#EBF0ED] disabled:border-[#E2DFD6] disabled:text-[#56605A] disabled:bg-[#F2F0EA] disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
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
              className="mt-2.5 h-11 w-full bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] disabled:bg-[#E2DFD6] disabled:text-[#56605A] disabled:cursor-not-allowed transition-colors cursor-pointer tabular-nums"
            >
              {isOutOfStock
                ? 'Currently Out of Stock'
                : `Order with Cash on Delivery — ${formatInr(selectedVariant.priceInr * quantity)}`}
            </button>

            {/* Trust notes */}
            <div className="mt-5 pt-4 border-t border-[#E2DFD6] space-y-2 text-xs text-[#56605A]">
              <div className="flex items-center gap-2">
                <Banknote className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
                <span>Pay cash on delivery · Verified Google Sign-In required at checkout</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
                <span>Free delivery on orders above {formatInr(FREE_SHIPPING_THRESHOLD_INR)}</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1B3B2F] shrink-0" strokeWidth={1.6} />
                <span>{product.originNote}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Formulation Details */}
        <div className="p-6 md:p-8 border-t border-[#E2DFD6] bg-white space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2DFD6]">
            <h3 className="text-sm font-semibold text-[#1A211D]">About the Formulation</h3>
            {onOpenFullPage && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullPage(product.slug || product.id);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B3B2F] hover:underline cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Full Product Page</span>
              </button>
            )}
          </div>
          <RichDescription
            content={product.description}
            className="text-sm text-[#56605A] leading-relaxed"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E2DFD6]">
            <div>
              <h3 className="text-sm font-semibold text-[#1A211D] mb-2">Key Herbs</h3>
              <p className="text-sm text-[#56605A] leading-relaxed">
                {product.keyHerbs.join(' · ')}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#1A211D] mb-2">How to Use</h3>
              <RichDescription
                content={product.howToUse}
                className="text-sm text-[#56605A] leading-relaxed"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
