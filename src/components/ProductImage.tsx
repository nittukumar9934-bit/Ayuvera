import { Leaf } from 'lucide-react';
import { useState } from 'react';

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

  if (failed || !src) {
    return (
      <div className="w-full h-full bg-[#F2F0EA] flex flex-col items-center justify-center p-6 text-center text-[#56605A]">
        <Leaf className="w-8 h-8 mb-2 text-[#1B3B2F]/60" strokeWidth={1.5} />
        <span className="font-display text-lg text-[#1A211D]">{title || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={{ objectPosition }}
      loading="eager"
    />
  );
}
