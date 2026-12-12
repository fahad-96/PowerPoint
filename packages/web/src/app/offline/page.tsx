import Link from 'next/link';

export const metadata = { title: 'You’re offline' };

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-secondary px-5 py-12 text-primary">
      <section className="w-full max-w-lg rounded-2xl border border-primary bg-card p-8 text-center shadow-xl sm:p-10">
        <img src="/power-point-emblem.png" alt="Power Point Electricals" className="mx-auto h-16 w-16 rounded-xl object-contain" />
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-gold">Connection unavailable</p>
        <h1 className="mt-3 font-display text-3xl">You’re offline</h1>
        <p className="mt-3 text-sm text-tertiary">Reconnect to your network to access live shop data. Private invoices and account records are never stored for offline viewing.</p>
        <Link href="/dashboard" className="btn btn-primary mt-7">Try the dashboard again</Link>
      </section>
    </main>
  );
}
