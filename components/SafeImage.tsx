'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Package } from 'lucide-react';
import { isSafeNextImageSrc } from '@/lib/security-utils';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanSrc = src?.trim() ?? '';
  const failed = failedSrc === cleanSrc;

  if (!cleanSrc || failed || !isSafeNextImageSrc(cleanSrc)) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 mb-2 stroke-[1.5]" />
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={cleanSrc}
      alt={alt}
      width={1200}
      height={900}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(cleanSrc)}
      className={className}
    />
  );
}
