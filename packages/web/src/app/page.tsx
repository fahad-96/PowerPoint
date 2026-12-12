'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, LockKeyhole, UserRoundPlus } from 'lucide-react';
import { AnimatedBrandMark } from '@/components/shared';
import { FloatingBolts } from '@/components/FloatingBolts';

export default function HomePage() {
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? { duration: 0 } : { duration: 0.38, delay: 0.28, ease: 'easeOut' as const };

  return <main className="brand-portal relative isolate flex min-h-[100svh] items-center justify-center overflow-hidden px-5 py-10 text-center sm:px-8">
    <div className="hero-glow" aria-hidden="true" />
    <div className="grid-texture pointer-events-none absolute inset-0 opacity-25" />
    <FloatingBolts count={10} />
    <div className="relative z-10 mx-auto flex w-full max-w-md flex-col items-center">
      <AnimatedBrandMark size={144} />
      <motion.div initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={reveal} className="mt-7">
        <p className="font-display text-3xl leading-none tracking-wide sm:text-4xl">POWER <span className="gold-text">POINT</span></p>
        <p className="mt-2 text-[10px] font-bold uppercase tracking-[.34em] text-[var(--muted)]">Electricals</p>
      </motion.div>
      <motion.div initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.4, delay: 0.58, ease: 'easeOut' }} className="mt-10 w-full">
        <p className="text-sm text-[var(--muted)]">Billing, inventory and shop management in one place.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link href="/login" className="brand-portal-action brand-portal-primary"><LockKeyhole className="h-4 w-4" />Sign in<ArrowRight className="ml-auto h-4 w-4" /></Link>
          <Link href="/register" className="brand-portal-action brand-portal-secondary"><UserRoundPlus className="h-4 w-4" />Create account</Link>
        </div>
      </motion.div>
      <motion.p initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.4, delay: 0.9 }} className="mt-8 text-[10px] text-[var(--muted)]">Secure business workspace · Developed by Hazim Manzoor</motion.p>
    </div>
  </main>;
}
