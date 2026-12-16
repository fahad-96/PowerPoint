'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, LockKeyhole, UserRoundPlus } from 'lucide-react';
import { AnimatedBrandMark } from '@/components/shared';
import { LiquidBackdrop } from '@/components/liquid-backdrop';

export default function HomePage() {
  const reduceMotion = useReducedMotion();

  return (
    <main className="relative isolate flex min-h-[100svh] items-center justify-center overflow-hidden p-gutter-md sm:p-gutter-lg text-center">
      <LiquidBackdrop />

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.35, ease: 'easeOut' }}
        className="glass-panel relative z-10 mx-auto flex w-full max-w-md flex-col items-center p-gutter-lg sm:p-gutter-xl shadow-[0_24px_60px_-12px_rgba(0,27,62,0.20)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)]"
      >
        <AnimatedBrandMark size={112} loop={false} />

        <div className="mt-6">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-light-surface-container-lowest/55 dark:bg-dark-surface-container-high/55 border border-light-surface-container-lowest/65 dark:border-dark-on-surface/15 px-3 py-1">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            <span className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
              GST Billing · POS · Inventory
            </span>
          </div>
          <h1 className="font-display text-display-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Power Point
          </h1>
          <p className="mt-2 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Billing, inventory, GST compliance, and shop intelligence in one calm Liquid Glass workspace.
          </p>
        </div>

        <div className="mt-7 grid w-full gap-gutter-sm sm:grid-cols-2">
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary/85 dark:bg-dark-primary/90 backdrop-blur-xl border border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 text-light-on-primary dark:text-dark-on-primary px-5 py-3 font-label text-label-lg shadow-sm transition hover:bg-light-primary-container active:scale-95"
          >
            <LockKeyhole className="h-4 w-4" />
            <span>Sign in</span>
            <ArrowRight className="ml-auto h-4 w-4" />
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-container-lowest/60 dark:bg-dark-surface-container-high/55 backdrop-blur-xl border border-light-outline-variant/80 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface px-5 py-3 font-label text-label-lg shadow-sm transition hover:bg-light-surface-container-lowest/90 active:scale-95"
          >
            <UserRoundPlus className="h-4 w-4" />
            <span>Create account</span>
          </Link>
        </div>

        <p className="mt-6 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Secure business workspace · Developed by Hazim Manzoor
        </p>
      </motion.div>
    </main>
  );
}
