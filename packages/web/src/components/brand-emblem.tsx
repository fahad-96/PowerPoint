'use client';

import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';

export function BrandEmblem({
  alt = 'Power Point Electricals',
  width = 48,
  height = 48,
  className = '',
}: {
  alt?: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  const logoUrl = useStore((state) => state.shop?.logoUrl?.trim());
  const [customLogoFailed, setCustomLogoFailed] = useState(false);
  useEffect(() => setCustomLogoFailed(false), [logoUrl]);
  const useCustomLogo = Boolean(logoUrl && !customLogoFailed);
  return (
    <img
      src={useCustomLogo ? logoUrl! : '/images/power-point-emblem-glass.png'}
      alt={alt}
      width={width}
      height={height}
      className={className}
      onError={useCustomLogo ? () => setCustomLogoFailed(true) : undefined}
    />
  );
}
