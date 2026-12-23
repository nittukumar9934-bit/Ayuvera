import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ProductImage } from './ProductImage';

interface ProductImageSliderProps {
  images: string[];
  alt: string;
  objectPosition?: string;
  badge?: string;
  badgeTone?: 'default' | 'danger';
  intervalMs?: number;
  aspectClassName?: string;
  showThumbnails?: boolean;
}

export function ProductImageSlider({
  images,
  alt,
  objectPosition = 'center center',
  badge,
  badgeTone = 'default',
  intervalMs = 5000,
  aspectClassName = 'aspect-[4/3] lg:aspect-square',
  showThumbnails = true,
}: ProductImageSliderProps) {
  const slides = useMemo(() => {
    const cleaned = images.map((u) => (u || '').trim()).filter(Boolean);
    return Array.from(new Set(cleaned));
  }, [images]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Reset slide index when the product's images list changes
  const slidesKey = slides.join('|');
  useEffect(() => {
    setIndex(0);
    setLightboxOpen(false);
  }, [slidesKey]);

  // Auto-advance every 5s when multiple images exist, respecting hover/focus/lightbox/reduced-motion
  useEffect(() => {
    if (slides.length <= 1 || paused || lightboxOpen) return;
    let reducedMotion = false;
    try {
      reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      reducedMotion = false;
    }
    if (reducedMotion) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [slides.length, paused, lightboxOpen, intervalMs]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowRight' && slides.length > 1) {
        setIndex((prev) => (prev + 1) % slides.length);
      } else if (e.key === 'ArrowLeft' && slides.length > 1) {
        setIndex((prev) => (prev - 1 + slides.length) % slides.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, slides.length]);

  const currentSrc = slides[index] || slides[0] || '';
  const hasMultiple = slides.length > 1;

  const goPrev = () => setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setIndex((prev) => (prev + 1) % slides.length);

  return (
    <div
      className="space-y-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Main Viewport — responsive with original image dimensions */}
      <div
        className={`relative bg-white border border-[#E2DFD6] ${aspectClassName} flex items-center justify-center overflow-hidden group`}
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => setLightboxOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setLightboxOpen(true);
            }
          }}
          aria-label="Open full-size image view"
          className="w-full flex items-center justify-center cursor-zoom-in"
        >
          <ProductImage
            src={currentSrc}
            alt={hasMultiple ? `${alt} — image ${index + 1} of ${slides.length}` : alt}
            title={alt}
            objectPosition={objectPosition}
            className="w-full h-auto max-h-[75vh] object-contain block mx-auto transition-opacity duration-300"
          />
        </div>

        {badge && (
          <span
            className={`absolute top-4 left-4 px-3 py-1 text-xs font-medium tracking-wide pointer-events-none ${
              badgeTone === 'danger'
                ? 'bg-[#7F1D1D] text-[#FAF9F6]'
                : 'bg-[#FAF9F6]/92 text-[#1B3B2F]'
            }`}
          >
            {badge}
          </span>
        )}

        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label="Zoom product image"
          className="absolute top-4 right-4 w-9 h-9 bg-[#FAF9F6]/90 border border-[#E2DFD6] flex items-center justify-center text-[#1A211D] hover:bg-white transition-colors cursor-pointer"
        >
          <Expand className="w-4 h-4" />
        </button>

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous product image"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-[#FAF9F6]/90 border border-[#E2DFD6] flex items-center justify-center text-[#1A211D] hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next product image"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-[#FAF9F6]/90 border border-[#E2DFD6] flex items-center justify-center text-[#1A211D] hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-1.5">
              {slides.map((_, i) => {
                const active = i === index;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`View image ${i + 1}`}
                    aria-current={active ? 'true' : undefined}
                    className={`h-1.5 transition-all cursor-pointer ${
                      active ? 'w-6 bg-[#1B3B2F]' : 'w-2 bg-[#1A211D]/25 hover:bg-[#1A211D]/50'
                    }`}
                  />
                );
              })}
            </div>

            <div className="absolute bottom-3 right-3 px-2 py-0.5 bg-[#182B23]/75 text-[#FAF9F6] text-[11px] font-mono tabular-nums">
              {index + 1}/{slides.length}
            </div>
          </>
        )}
      </div>

      {/* Thumbnail Strip showing all images without cropping */}
      {showThumbnails && hasMultiple && (
        <div
          className="grid grid-cols-5 sm:grid-cols-6 gap-2"
          role="tablist"
          aria-label="All product images"
        >
          {slides.map((src, i) => {
            const active = i === index;
            return (
              <button
                key={`${src}-${i}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Show image ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`aspect-square bg-white border p-1 flex items-center justify-center overflow-hidden transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1B3B2F] ring-1 ring-[#1B3B2F]'
                    : 'border-[#E2DFD6] hover:border-[#1B3B2F]/60 opacity-80 hover:opacity-100'
                }`}
              >
                <ProductImage
                  src={src}
                  alt={`${alt} thumbnail ${i + 1}`}
                  className="max-w-full max-h-full w-auto h-auto object-contain"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Fullscreen Zoom Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} fullscreen gallery`}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen image"
            className="absolute top-4 right-4 w-10 h-10 bg-white/95 text-[#1A211D] flex items-center justify-center hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="relative max-w-4xl w-full max-h-[78vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <ProductImage
              src={currentSrc}
              alt={alt}
              className="max-w-full max-h-[78vh] w-auto h-auto object-contain bg-white"
            />
            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous image"
                  className="absolute left-2 sm:-left-14 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 text-[#1A211D] flex items-center justify-center hover:bg-white cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next image"
                  className="absolute right-2 sm:-right-14 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 text-[#1A211D] flex items-center justify-center hover:bg-white cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {hasMultiple && (
            <div
              className="mt-4 flex items-center gap-2 overflow-x-auto max-w-full pb-1"
              onClick={(e) => e.stopPropagation()}
            >
              {slides.map((src, i) => (
                <button
                  key={`lb-${i}`}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={`w-14 h-14 shrink-0 border-2 bg-white p-0.5 flex items-center justify-center overflow-hidden cursor-pointer ${
                    i === index ? 'border-white' : 'border-white/30 opacity-70 hover:opacity-100'
                  }`}
                >
                  <ProductImage src={src} alt="" className="max-w-full max-h-full w-auto h-auto object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
