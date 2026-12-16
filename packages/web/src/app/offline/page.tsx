import Link from 'next/link';
import { LiquidBackdrop } from '@/components/liquid-backdrop';

export const metadata = { title: 'You’re offline' };

export default function OfflinePage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center p-gutter-md sm:p-gutter-lg">
      <LiquidBackdrop />
      <section className="glass-panel w-full max-w-md p-gutter-xl text-center">
        <img
          src="/images/power-point-emblem-glass.png"
          alt="Power Point Electricals"
          className="mx-auto h-16 w-16 rounded-lg object-cover shadow-md"
        />
        <p className="mt-6 font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
          Connection unavailable
        </p>
        <h1 className="mt-2 font-display text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface">
          You’re offline
        </h1>
        <p className="mt-3 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Reconnect to your network to access live shop data. Private invoices and account records are never stored for offline viewing.
        </p>
        <Link
          href="/dashboard"
          className="mt-7 inline-flex items-center justify-center rounded-full bg-light-primary/85 dark:bg-dark-primary/90 backdrop-blur-xl border border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 px-6 py-3 font-label text-label-lg text-light-on-primary dark:text-dark-on-primary shadow-sm"
        >
          Try the dashboard again
        </Link>
      </section>
    </main>
  );
}
