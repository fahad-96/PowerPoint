import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: { default: 'Power Point Electricals — Liquid Glass GST & POS', template: '%s | Power Point Electricals' },
  description: 'Billing, inventory, GST and business intelligence for modern electrical retailers.',
  icons: { icon: '/images/power-point-emblem-glass.png', apple: '/images/power-point-emblem-glass.png' },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Power Point' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#F9F9FF',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const themeScript = `(function(){try{var saved=JSON.parse(localStorage.getItem('electric-shop-store')||'{}');var state=saved.state||{};var theme=state.theme||'light';var designs=['liquid-glass','classic','neumorphism','glassmorphism','minimalism','spatial-ui'];var design=designs.includes(state.designTheme)?state.designTheme:'liquid-glass';var root=document.documentElement;root.dataset.uiTheme=design;var dark=theme==='dark'||(theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);root.classList.toggle('dark',dark);var metas=document.querySelectorAll('meta[name="theme-color"]');if(!metas.length){var meta=document.createElement('meta');meta.name='theme-color';document.head.appendChild(meta);metas=[meta]}Array.from(metas).forEach(function(meta){meta.setAttribute('content',dark?'#10131A':'#F9F9FF');meta.removeAttribute('media')});var status=document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');if(status)status.setAttribute('content','black-translucent')}catch(e){}})();`;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700&family=Spline+Sans+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased selection:bg-light-primary/20 dark:selection:bg-dark-primary/25">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
