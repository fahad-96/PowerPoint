import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Power Point Electricals — Electric Commerce',
    short_name: 'Power Point',
    description: 'Billing, inventory, GST and business management for Power Point Electricals.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#0b0a08',
    theme_color: '#d4a017',
    icons: [
      { src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/pwa-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
