import { Leaf } from 'lucide-react';
import { useEffect, useState } from 'react';
import { extractMediaId, isMediaUrl } from '../lib/imageUpload';
import { getCachedMediaDataUrl, resolveMediaDataUrl } from '../lib/storeService';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  objectPosition?: string;
  title?: string;
}

export function ProductImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  objectPosition = 'center center',
  title,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => {
    if (!src) return '';
    if (!isMediaUrl(src)) return src;
    return getCachedMediaDataUrl(extractMediaId(src)) || '';
  });

  useEffect(() => {
    setFailed(false);
    if (!src) {
      setResolvedSrc('');
      return;
    }
    if (!isMediaUrl(src)) {
      setResolvedSrc(src);
      return;
    }
    const immediate = getCachedMediaDataUrl(extractMediaId(src));
    if (immediate) {
      setResolvedSrc(immediate);
      return;
    }
    let active = true;
    setResolvedSrc('');
    resolveMediaDataUrl(src).then((dataUrl) => {
      if (!active) return;
      if (dataUrl) setResolvedSrc(dataUrl);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-[#F2F0EA] flex flex-col items-center justify-center p-6 text-center text-[#56605A]">
        <Leaf className="w-8 h-8 mb-2 text-[#1B3B2F]/60" strokeWidth={1.5} />
        <span className="font-display text-lg text-[#1A211D]">{title || alt}</span>
      </div>
    );
  }

  if (!resolvedSrc) {
    return <div className="w-full h-full bg-[#F2F0EA]" aria-hidden="true" />;
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={{ objectPosition }}
      loading="eager"
    />
  );
}
