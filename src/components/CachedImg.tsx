import { useEffect, useState } from 'react';
import { resolveCachedImageUrl } from '../services/tauriBridge';

interface CachedImgProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackText?: string;
}

export function CachedImg({ src, alt, className = '', fallbackText }: CachedImgProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    if (!src) {
      setResolvedSrc('');
      return;
    }
    resolveCachedImageUrl(src).then((uri) => {
      if (active) setResolvedSrc(uri);
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (!src || failed || !resolvedSrc) {
    return (
      <div
        className={`flex items-center justify-center bg-white/[0.06] text-[10px] font-semibold text-slate-400 select-none ${className}`}
        aria-label={alt}
      >
        {fallbackText ? fallbackText.slice(0, 2).toUpperCase() : '—'}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
