import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { formatInr } from '../data/products';
import { Product, ProductVariant } from '../types/store';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product, variant: ProductVariant) => void;
  onOpenDetail: (product: Product, variantId: string) => void;
}

export function ProductCard({
  product,
  onAddToCart,
  onOpenDetail,
}: ProductCardProps) {
  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0].id);
  const [justAdded, setJustAdded] = useState(false);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];

  const discountPct = Math.round(
    ((selectedVariant.mrpInr - selectedVariant.priceInr) / selectedVariant.mrpInr) * 100
  );

  const isOutOfStock = !selectedVariant.inStock;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    onAddToCart(product, selectedVariant);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group flex flex-col bg-white border border-[#E2DFD6] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-14px_rgba(27,59,47,0.18)]">
      {/* Image */}
      <button
        type="button"
        onClick={() => onOpenDetail(product, selectedVariant.id)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-white border-b border-[#E2DFD6]/60 flex items-center justify-center p-2 text-left cursor-pointer"
        aria-label={`View details for ${product.name}`}
      >
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          title={product.name}
          objectPosition={product.imagePosition}
          className="max-w-full max-h-full w-auto h-auto object-contain transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {isOutOfStock ? (
          <span className="absolute top-3 left-3 bg-[#7F1D1D] px-2.5 py-1 text-[11px] font-medium text-[#FAF9F6] tracking-wide">
            Out of Stock
          </span>
        ) : (
          product.tag && (
            <span className="absolute top-3 left-3 bg-[#FAF9F6]/92 px-2.5 py-1 text-[11px] font-medium text-[#1B3B2F] tracking-wide">
              {product.tag}
            </span>
          )
        )}
      </button>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-[#56605A] mb-2">
          <span>{product.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{product.shortNote}</span>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product, selectedVariant.id)}
          className="text-left cursor-pointer"
        >
          <h3 className="font-display text-2xl font-medium leading-snug text-[#1A211D] group-hover:text-[#1B3B2F] transition-colors">
            {product.name}
          </h3>
        </button>

        <p className="text-sm text-[#56605A] leading-relaxed mt-1.5 mb-4 line-clamp-2">
          {product.subtitle}
        </p>

        {/* Variant selector */}
        <div className="mt-auto">
          <div className="flex flex-wrap gap-1.5 mb-4" role="group" aria-label={`Pack size for ${product.name}`}>
            {product.variants.map((variant) => {
              const active = variant.id === selectedVariant.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedVariantId(variant.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? variant.inStock
                        ? 'border-[#1B3B2F] bg-[#1B3B2F] text-[#FAF9F6]'
                        : 'border-[#7F1D1D] bg-[#7F1D1D] text-[#FAF9F6]'
                      : variant.inStock
                        ? 'border-[#E2DFD6] bg-[#FAF9F6] text-[#56605A] hover:border-[#1B3B2F]/50 hover:text-[#1A211D]'
                        : 'border-[#E2DFD6] bg-[#F2F0EA] text-[#56605A]/70 line-through'
                  }`}
                >
                  {variant.label.replace(' Bottle', '').replace(' (200 ml)', '').replace(' (400 ml)', '').replace(' Veg Capsules', ' caps').replace(' Glass Jar', '')}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E2DFD6]">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-base font-semibold text-[#1A211D]">
                {formatInr(selectedVariant.priceInr)}
              </span>
              <span className="text-xs text-[#56605A] line-through">
                {formatInr(selectedVariant.mrpInr)}
              </span>
              <span className="text-xs font-medium text-[#1B3B2F]">
                {discountPct}% off
              </span>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleQuickAdd}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                isOutOfStock
                  ? 'bg-[#E2DFD6] text-[#56605A] cursor-not-allowed'
                  : justAdded
                    ? 'bg-[#2B5946] text-[#FAF9F6] cursor-pointer'
                    : 'bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] cursor-pointer'
              }`}
            >
              {isOutOfStock ? (
                <span>Out of Stock</span>
              ) : justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
