import { Check, Copy, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PopupConfig, RouteKey } from '../types/store';
import { ProductImage } from './ProductImage';

interface PopupAnnouncementProps {
  config: PopupConfig;
  open: boolean;
  onClose: () => void;
  onNavigate: (route: RouteKey) => void;
}

export function PopupAnnouncement({
  config,
  open,
  onClose,
  onNavigate,
}: PopupAnnouncementProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const copyCode = async () => {
    if (!config.promoCode) return;
    try {
      await navigator.clipboard.writeText(config.promoCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="popup-announcement-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-[#FAF9F6] border border-[#E2DFD6] shadow-2xl text-center overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close announcement"
          className="absolute top-3 right-3 z-10 w-9 h-9 flex items-center justify-center bg-[#FAF9F6]/90 text-[#56605A] hover:text-[#1A211D] hover:bg-[#F2F0EA] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {config.imageUrl && (
          <div className="w-full max-h-64 bg-white border-b border-[#E2DFD6] flex items-center justify-center overflow-hidden">
            <ProductImage
              src={config.imageUrl}
              alt={config.title || 'Store announcement'}
              className="w-full h-auto max-h-64 object-contain block"
            />
          </div>
        )}

        <div className="p-8">
          <p className="text-xs font-medium text-[#1B3B2F] tracking-wide mb-3">
            Ayuvera Natural Announcement
          </p>
          <h2
            id="popup-announcement-title"
          className="font-display text-3xl sm:text-4xl font-medium text-[#1A211D] leading-tight mb-3"
        >
          {config.title}
        </h2>
        <p className="text-sm text-[#56605A] leading-relaxed mb-6">
          {config.message}
        </p>

        {config.promoCode && (
          <div className="mb-6 bg-white border border-[#E2DFD6] px-4 py-3 flex items-center justify-between gap-3">
            <div className="text-left">
              <div className="text-[11px] text-[#56605A]">Gift / Promo Code</div>
              <div className="font-mono text-sm font-medium text-[#1A211D]">
                {config.promoCode}
              </div>
            </div>
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#EBF0ED] text-[#1B3B2F] hover:bg-[#DDE6E0] transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate(config.ctaRoute || 'home');
            }}
            className="px-6 py-3 text-sm font-medium bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] transition-colors cursor-pointer"
          >
            {config.ctaLabel || 'Explore Store'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 text-sm font-medium border border-[#E2DFD6] bg-white text-[#1A211D] hover:bg-[#F2F0EA] transition-colors cursor-pointer"
          >
            Dismiss
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
