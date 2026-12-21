import { ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { RouteKey } from '../types/store';

interface NavbarProps {
  cartCount: number;
  announcementText: string;
  activeRoute: RouteKey;
  onNavigate: (route: RouteKey) => void;
  onOpenCart: () => void;
  onOpenOrders: () => void;
}

export function Navbar({
  cartCount,
  announcementText,
  activeRoute,
  onNavigate,
  onOpenCart,
  onOpenOrders,
}: NavbarProps) {
  const [bannerVisible, setBannerVisible] = useState(true);

  const linkCls = (route: RouteKey) =>
    `hover:text-[#1A211D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      activeRoute === route ? 'text-[#1A211D] underline' : ''
    }`;

  return (
    <div className="sticky top-0 z-40">
      {bannerVisible && announcementText && (
        <div className="bg-[#1B3B2F] text-[#FAF9F6] h-9 px-4 flex items-center justify-between text-xs">
          <div className="flex-1 text-center truncate tracking-wide">
            {announcementText}
          </div>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            aria-label="Dismiss announcement"
            className="p-1 text-[#FAF9F6]/80 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E2DFD6] px-6 md:px-10 h-16 flex items-center justify-between gap-8 max-w-full">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-2xl font-semibold tracking-tight text-[#1A211D] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ayuvera
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#56605A]"
        >
          <button
            type="button"
            onClick={() => {
              onNavigate('home');
              window.setTimeout(() => {
                document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
              }, 80);
            }}
            className={linkCls('home')}
          >
            Shop
          </button>
          <button
            type="button"
            onClick={() => onNavigate('gift-cards')}
            className={linkCls('gift-cards')}
          >
            Gift Cards
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className={linkCls('about')}
          >
            About
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className={linkCls('contact')}
          >
            Contact
          </button>
          <button
            type="button"
            onClick={onOpenOrders}
            className="hover:text-[#1A211D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Orders
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            aria-label={`Open shopping bag with ${cartCount} items`}
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>
        </div>
      </header>
    </div>
  );
}
