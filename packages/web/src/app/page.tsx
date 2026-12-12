import Link from 'next/link';
import { BrandEmblem } from '@/components/brand-emblem';
import { ShoppingCart, Package, Users, CreditCard, BarChart3, Shield, Phone, CheckCircle2, ArrowRight } from 'lucide-react';
import { FloatingBolts } from '@/components/FloatingBolts';
import { Reveal } from '@/components/Reveal';
import { ThemeToggle } from '@/components/ThemeToggle';

const features = [
  { icon: ShoppingCart, title: 'GST Billing', desc: 'Create GST-compliant invoices with CGST/SGST/IGST calculations, HSN codes, and automatic invoice numbering.' },
  { icon: Package, title: 'Inventory Management', desc: 'Track stock levels, set minimum alerts, manage categories, and handle purchase/sales stock updates.' },
  { icon: Users, title: 'Customer & Supplier CRM', desc: 'Manage customers and suppliers with GSTIN validation, credit limits, and ledger statements.' },
  { icon: CreditCard, title: 'Payments & Expenses', desc: 'Record payments, track expenses by category, and maintain complete financial records.' },
  { icon: BarChart3, title: 'Reports & Analytics', desc: 'GSTR-1, GSTR-3B, profit & loss, stock reports, and dashboard with key metrics.' },
  { icon: Shield, title: 'Role-based Access', desc: 'Owner, Manager, Staff, and Accountant roles with granular permissions.' },
];

const ticker = ['GST Billing', 'Inventory', 'Customers', 'Suppliers', 'Payments', 'Expenses', 'GSTR-1', 'GSTR-3B', 'Profit & Loss', 'Stock Reports'];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-surface-50 text-surface-900 dark:bg-surface-950 dark:text-surface-100">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-primary-500/20 bg-surface-50/85 backdrop-blur-lg dark:bg-surface-950/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <BrandEmblem alt="Power Point Electricals" width={46} height={46} className="rounded-full ring-1 ring-primary-400/40" />
            <span className="leading-none">
              <span className="block font-display text-xl">POWER POINT</span>
              <span className="mt-1 block font-mono text-[10px] tracking-[0.22em] text-primary-700 dark:text-primary-400">ELECTRICALS</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href="/login" className="hidden px-3 py-2 text-sm font-medium text-surface-600 transition-colors hover:text-surface-900 dark:text-surface-400 dark:hover:text-surface-100 sm:inline">Sign In</Link>
            <Link href="/register" className="btn-primary btn-sm">Get Started</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div className="hero-glow" aria-hidden="true" />
        <FloatingBolts count={20} />

        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 pb-14 pt-8 sm:gap-10 sm:px-6 sm:pb-20 sm:pt-12 lg:grid-cols-[1.2fr_0.8fr] lg:gap-10 lg:px-8 lg:py-16">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-500/30 bg-white px-4 py-1.5 font-mono text-xs uppercase tracking-[0.16em] text-primary-700 dark:bg-surface-900 dark:text-primary-400">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary-500" />
              </span>
              Now with GST Billing & Inventory Management
            </div>

            <h1 className="font-display text-3xl leading-[1.05] sm:text-5xl lg:text-7xl">
              Complete GST Billing &{' '}
              <span className="text-gold-gradient">Inventory</span>{' '}
              Solution
            </h1>

            <p className="mt-6 max-w-2xl text-lg text-surface-600 dark:text-surface-400 sm:text-xl">
              A modern, Vyapar-like application for electric shops with GST billing,
              inventory management, customer/supplier management, and comprehensive reports.
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              <Link href="/register" className="btn-primary btn-lg">
                Get Started Free <ArrowRight className="h-5 w-5" />
              </Link>
              <Link href="/login" className="btn-secondary btn-lg">Sign In</Link>
            </div>

            <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-surface-500 dark:text-surface-400">
              {['GST Compliant', 'Real-time Inventory', 'Multi-user Roles'].map((t) => (
                <div key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-success-500" /> {t}
                </div>
              ))}
            </div>
          </div>

          {/* Emblem with rotating rings */}
          <div className="relative mx-auto aspect-square w-[min(78vw,26rem)]" aria-hidden="true">
            <span className="absolute inset-0 animate-spin-slower rounded-full border-2 border-dashed border-primary-400/30" />
            <span className="absolute inset-[4%] animate-spin-reverse rounded-full border-2 border-primary-400/10 border-t-primary-400" />
            <BrandEmblem alt="" width={520} height={520} className="absolute inset-[9%] h-[82%] w-[82%] animate-bob rounded-full shadow-glow" />
          </div>
        </div>
      </section>

      {/* Ticker */}
      <div className="marquee overflow-hidden border-y border-primary-500/20 bg-surface-100 py-3 dark:bg-surface-900" aria-hidden="true">
        <div className="marquee-track">
          {[...ticker, ...ticker].map((t, i) => (
            <span key={i} className="mx-6 whitespace-nowrap font-mono text-xs font-bold uppercase tracking-[0.2em] text-primary-700 dark:text-primary-400">
              {t} <span className="ml-12 text-surface-400">⚡</span>
            </span>
          ))}
        </div>
      </div>

      {/* Features */}
      <section className="px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <Reveal className="mb-16 text-center">
            <h2 className="font-display text-4xl sm:text-5xl">
              Everything you need to <span className="text-gold-gradient">run your shop</span>
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-surface-600 dark:text-surface-400">
              Powerful features designed specifically for Indian electrical shops
            </p>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, i) => (
              <Reveal key={feature.title} delay={(i % 3) * 0.1}>
                <div className="group h-full rounded-2xl border border-surface-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-primary-500/70 hover:shadow-card-hover dark:border-surface-800 dark:bg-surface-900">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-400/15 transition-colors group-hover:bg-gradient-to-b group-hover:from-primary-300 group-hover:to-primary-500">
                    <feature.icon className="h-6 w-6 text-primary-700 transition-colors group-hover:text-surface-950 dark:text-primary-400" />
                  </div>
                  <h3 className="font-display text-2xl">{feature.title}</h3>
                  <p className="mt-2 text-surface-600 dark:text-surface-400">{feature.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 sm:px-6 sm:pb-28 lg:px-8">
        <Reveal className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-gradient-to-b from-primary-300 to-primary-500 px-6 py-16 text-center text-surface-950 shadow-glow">
          <h2 className="font-display text-4xl sm:text-5xl">Ready to streamline your shop operations?</h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-surface-900/80">
            Join thousands of electric shop owners using Power Point Electricals for
            their daily billing and inventory needs.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
            <Link href="/register" className="inline-flex items-center justify-center gap-2 rounded-lg bg-surface-950 px-8 py-3 text-base font-semibold text-primary-300 transition-all hover:-translate-y-0.5 hover:bg-surface-900">
              Start Free Trial <ArrowRight className="h-5 w-5" />
            </Link>
            <Link href="/login" className="inline-flex items-center justify-center rounded-lg border-2 border-surface-950 px-8 py-3 text-base font-semibold transition-all hover:-translate-y-0.5 hover:bg-surface-950/10">
              Sign In
            </Link>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="border-t border-primary-500/20 bg-surface-100 dark:bg-surface-950">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <Link href="/" className="mb-4 inline-flex items-center gap-3">
                <BrandEmblem alt="" width={48} height={48} className="rounded-full ring-1 ring-primary-400/40" />
                <span className="leading-none">
                  <span className="block font-display text-xl">POWER POINT</span>
                  <span className="mt-1 block font-mono text-[10px] tracking-[0.22em] text-primary-700 dark:text-primary-400">ELECTRICALS</span>
                </span>
              </Link>
              <p className="mb-4 max-w-xs text-surface-600 dark:text-surface-400">
                Complete GST billing & inventory management solution for electric shops.
                Built for Indian businesses.
              </p>
              <div className="flex items-center gap-2 text-sm text-surface-600 dark:text-surface-400">
                <Phone className="h-4 w-4" />
                <a href="tel:9149984024" className="transition-colors hover:text-primary-600 dark:hover:text-primary-400">91499 84024</a>
              </div>
            </div>

            {[
              { title: 'Product', links: [['Features', '/register'], ['Pricing', '/login'], ['Documentation', '#'], ['API Reference', '#']] },
              { title: 'Company', links: [['About', '#'], ['Blog', '#'], ['Careers', '#'], ['Contact', '#']] },
              { title: 'Legal', links: [['Privacy Policy', '#'], ['Terms of Service', '#'], ['Cookie Policy', '#']] },
            ].slice(0, 3).map((col) => (
              <div key={col.title}>
                <h4 className="mb-4 font-mono text-xs font-bold uppercase tracking-[0.18em] text-primary-700 dark:text-primary-400">{col.title}</h4>
                <ul className="space-y-2 text-sm text-surface-600 dark:text-surface-400">
                  {col.links.map(([label, href]) => (
                    <li key={label}><Link href={href} className="transition-colors hover:text-primary-600 dark:hover:text-primary-400">{label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-surface-200 pt-8 dark:border-surface-800 md:flex-row">
            <p className="text-sm text-surface-500 dark:text-surface-400">© {new Date().getFullYear()} POWER POINT ELECTRICALS. All rights reserved.</p>
            <div className="flex items-center gap-6 text-sm text-surface-500 dark:text-surface-400">
              <a href="#" className="transition-colors hover:text-primary-600 dark:hover:text-primary-400">Twitter</a>
              <a href="#" className="transition-colors hover:text-primary-600 dark:hover:text-primary-400">LinkedIn</a>
              <a href="#" className="transition-colors hover:text-primary-600 dark:hover:text-primary-400">GitHub</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
