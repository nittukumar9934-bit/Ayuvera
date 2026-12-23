import { Banknote, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import {
  calculateShipping,
  FREE_SHIPPING_THRESHOLD_INR,
  formatInr,
} from '../data/products';
import { CartItem } from '../types/store';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onRemoveItem: (itemId: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const shipping = calculateShipping(subtotal);
  const total = subtotal + shipping;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_INR - subtotal);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md bg-[#FAF9F6] h-full flex flex-col border-l border-[#E2DFD6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2DFD6] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#1A211D]">
              Shopping Bag
            </h2>
            <p className="text-xs text-[#56605A] tabular-nums">
              {items.reduce((sum, i) => sum + i.quantity, 0)} item
              {items.reduce((sum, i) => sum + i.quantity, 0) === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-10 h-10 flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free shipping indicator */}
        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#EBF0ED] border-b border-[#E2DFD6] text-xs text-[#1B3B2F]">
            {remainingForFreeShipping > 0 ? (
              <span className="tabular-nums">
                Add {formatInr(remainingForFreeShipping)} more for free Cash on Delivery shipping.
              </span>
            ) : (
              <span>Your order qualifies for free Cash on Delivery shipping across India.</span>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-9 h-9 text-[#56605A]/50 mb-4" strokeWidth={1.4} />
              <p className="font-display text-2xl text-[#1A211D] mb-2">
                Your bag is empty
              </p>
              <p className="text-sm text-[#56605A] max-w-xs mb-6">
                Explore our slow-infused herbal oils, sulfate-free cleansers, and daily Ayurvedic supplements.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] transition-colors cursor-pointer"
              >
                Browse Products
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2DFD6]">
              {items.map((item) => (
                <li key={item.id} className="py-4 flex gap-4">
                  <div className="w-20 h-20 bg-white border border-[#E2DFD6]/60 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.productName}
                      title={item.productName}
                      objectPosition={item.imagePosition}
                      className="max-w-full max-h-full w-auto h-auto object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-medium text-[#1A211D] truncate">
                          {item.productName}
                        </h3>
                        <p className="text-xs text-[#56605A] mt-0.5">{item.variantLabel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.productName}`}
                        className="p-1 text-[#56605A] hover:text-[#8B2635] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E2DFD6] bg-white h-8">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.productName}`}
                          className="w-7 h-full flex items-center justify-center hover:bg-[#F2F0EA] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.productName}`}
                          className="w-7 h-full flex items-center justify-center hover:bg-[#F2F0EA] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="text-sm font-semibold text-[#1A211D] tabular-nums">
                        {formatInr(item.unitPriceInr * item.quantity)}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E2DFD6] bg-white">
            <div className="space-y-2 text-sm mb-4">
              <div className="flex justify-between text-[#56605A]">
                <span>Subtotal</span>
                <span className="tabular-nums text-[#1A211D]">{formatInr(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#56605A]">
                <span>Shipping</span>
                <span className="tabular-nums text-[#1A211D]">
                  {shipping === 0 ? 'Free' : formatInr(shipping)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-base text-[#1A211D] pt-2 border-t border-[#E2DFD6]">
                <span>Total (COD Payable)</span>
                <span className="tabular-nums">{formatInr(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full h-12 bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-[#56605A]">
              <Banknote className="w-3.5 h-3.5 text-[#1B3B2F]" />
              <span>No sign-in required · Cash on Delivery only</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
