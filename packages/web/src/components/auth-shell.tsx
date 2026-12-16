'use client';

import { ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { LiquidBackdrop } from './liquid-backdrop';
import { BrandEmblem } from './brand-emblem';
import { useStore } from '@/lib/store';

export function AuthShell({
  children,
  mode,
}: {
  children: ReactNode;
  mode: 'login' | 'register' | 'recovery';
}) {
  const { theme, setTheme } = useStore();
  const subtitle =
    mode === 'login'
      ? 'Sign in to your GST billing & inventory workspace'
      : mode === 'register'
        ? 'Set up your shop and owner account in a minute'
        : 'Securely regain access to your workspace';

  return (
    <main className="auth-layout relative flex min-h-screen items-center justify-center p-gutter-md sm:p-gutter-lg">
      <LiquidBackdrop />

      <button
        type="button"
        aria-label="Toggle color theme"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        className="fixed right-4 top-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container-lowest/45 dark:bg-dark-surface-container-low/55 backdrop-blur-2xl border border-light-surface-container-lowest/60 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface shadow-sm transition hover:scale-105"
      >
        {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      </button>

      <div className="w-full max-w-md">
        <section className="glass-panel p-gutter-lg sm:p-gutter-xl shadow-[0_24px_60px_-12px_rgba(0,27,62,0.20)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)] flex flex-col gap-gutter-lg">
          <header className="flex flex-col items-center text-center gap-gutter-sm">
            <BrandEmblem
              alt="Power Point Electricals"
              width={56}
              height={56}
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg object-cover shadow-md"
            />
            <div>
              <h1 className="font-display text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Power Point
              </h1>
              <p className="font-body text-body-sm sm:text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                {subtitle}
              </p>
            </div>
          </header>

          {children}
        </section>

        <p className="mt-5 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          © {new Date().getFullYear()} Power Point Electricals · Multi-tenant GST &amp; POS
        </p>
      </div>
    </main>
  );
}
