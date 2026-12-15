import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: { default: 'Power Point Electricals — Electric Commerce', template: '%s | Power Point Electricals' },
  description: 'Billing, inventory, GST and business intelligence for modern electrical retailers.',
  icons: { icon: '/power-point-emblem.png', apple: '/power-point-emblem.png' },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Power Point' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: 'cover', themeColor: '#faf6ea' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const themeScript = `(function(){try{var saved=JSON.parse(localStorage.getItem('electric-shop-store')||'{}');var state=saved.state||{};var theme=state.theme||'system';var designs=['classic','neumorphism','glassmorphism','minimalism','liquid-glass','spatial-ui'];var design=designs.includes(state.designTheme)?state.designTheme:'classic';var root=document.documentElement;root.dataset.uiTheme=design;var dark=theme==='dark'||(theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);root.classList.toggle('dark',dark);var metas=document.querySelectorAll('meta[name="theme-color"]');if(!metas.length){var meta=document.createElement('meta');meta.name='theme-color';document.head.appendChild(meta);metas=[meta]}Array.from(metas).forEach(function(meta){meta.setAttribute('content',dark?'#0b0a08':'#faf6ea');meta.removeAttribute('media')});var status=document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');if(status)status.setAttribute('content','black-translucent')}catch(e){}})();`;
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" /><link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" /></head><body className="font-sans antialiased"><Providers>{children}</Providers></body></html>;
}
