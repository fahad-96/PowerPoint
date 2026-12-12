'use client';

import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, CheckCircle2, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { Logo } from './shared';

export function AuthShell({ children, mode }: { children: ReactNode; mode: 'login' | 'register' | 'recovery' }) {
  return <main className="auth-layout relative min-h-screen overflow-hidden bg-[#0b0a08] text-[#f4efe3] lg:grid lg:grid-cols-[1.05fr_.95fr]">
    <div className="grid-texture absolute inset-0 opacity-20" />
    <div className="pointer-events-none absolute inset-0 overflow-hidden">{[{ left: '7%', top: '18%', size: 34, delay: 0 }, { left: '42%', top: '72%', size: 22, delay: 1.2 }, { left: '82%', top: '12%', size: 26, delay: .5 }, { left: '62%', top: '84%', size: 42, delay: 2 }].map((bolt, index) => <Zap key={index} className="absolute animate-float text-gold/10" style={{ left: bolt.left, top: bolt.top, width: bolt.size, height: bolt.size, animationDelay: `${bolt.delay}s` }} />)}{Array.from({ length: 12 }).map((_, index) => <span key={index} className="absolute h-1 w-1 animate-spark rounded-full bg-gold" style={{ left: `${8 + ((index * 23) % 86)}%`, top: `${10 + ((index * 31) % 80)}%`, animationDelay: `${index * .32}s` }} />)}</div>
    <section className="relative hidden min-h-screen flex-col justify-between border-r border-gold/10 p-12 lg:flex xl:p-16">
      <Logo light />
      <div className="max-w-xl"><motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}><div className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-gold"><Sparkles className="h-3.5 w-3.5" />Built for ambitious retailers</div><h1 className="display-title text-6xl leading-[1.03] xl:text-7xl">Power every<br /><span className="gold-text">transaction.</span></h1><p className="mt-6 max-w-lg text-base leading-7 text-[#aaa28f]">One focused workspace for fast billing, live inventory, seamless GST reports and healthier cash flow.</p></motion.div>
        <motion.div className="mt-10 grid max-w-lg grid-cols-3 gap-3" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .2, duration: .5 }}>{[{ icon: Zap, title: 'Fast POS', text: 'Bill in seconds' }, { icon: BarChart3, title: 'Live insight', text: 'Know your margins' }, { icon: ShieldCheck, title: 'GST ready', text: 'Accurate reports' }].map(({ icon: Icon, title, text }) => <div key={title} className="rounded-2xl border border-gold/10 bg-[#14120e]/75 p-4 backdrop-blur"><Icon className="h-5 w-5 text-gold" /><p className="mt-4 text-xs font-bold">{title}</p><p className="mt-1 text-[10px] text-[#aaa28f]">{text}</p></div>)}</motion.div>
      </div>
      <div className="flex items-center gap-2 text-xs text-[#746f63]"><CheckCircle2 className="h-4 w-4 text-emerald-500" />Developed By Hazim Manzoor</div>
    </section>
    <section className="relative flex min-h-screen items-center justify-center px-5 py-10 sm:px-10"><div className="w-full max-w-md"><div className="mb-10 lg:hidden"><Logo light /></div><motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }} className="rounded-3xl border border-gold/15 bg-[#14120e]/90 p-6 shadow-2xl backdrop-blur-xl sm:p-8"><div className="mb-7"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-gold">{mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Start smarter' : 'Account recovery'}</p><h2 className="display-title mt-2 text-3xl">{mode === 'login' ? 'Sign in to Power Point Electricals' : mode === 'register' ? 'Create your workspace' : 'Reset your password'}</h2><p className="mt-2 text-xs leading-5 text-[#aaa28f]">{mode === 'login' ? 'Enter your details to power up your business.' : mode === 'register' ? 'Set up your shop and owner account in a minute.' : 'Securely regain access to your account.'}</p></div>{children}</motion.div><p className="mt-6 text-center text-[10px] text-[#746f63]">© {new Date().getFullYear()} Power Point Electricals · Secure business management</p></div></section>
  </main>;
}
