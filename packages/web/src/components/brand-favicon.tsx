'use client';

import { useEffect } from 'react';
import { useStore } from '@/lib/store';

export function BrandFavicon() {
  const logoUrl = useStore((state) => state.shop?.logoUrl?.trim());
  useEffect(() => {
    const href = logoUrl || '/power-point-emblem.png';
    document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach((link) => { link.href = href; });
  }, [logoUrl]);
  return null;
}
