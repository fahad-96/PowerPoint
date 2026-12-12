'use client';

import { ReactNode, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Notifications } from './shared';
import { BrandFavicon } from './brand-favicon';
import { PwaRegistration } from './pwa-registration';
import { useTheme } from '@/lib/hooks';

function ThemeController() { useTheme(); return null; }
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: false }, mutations: { retry: 0 } } }));
  return <MotionConfig reducedMotion="user"><QueryClientProvider client={queryClient}><ThemeController /><BrandFavicon /><PwaRegistration />{children}<Notifications /></QueryClientProvider></MotionConfig>;
}
