'use client';

export function LiquidBackdrop() {
  return (
    <div className="liquid-backdrop fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden="true">
      <img
        src="/images/liquid-glass-light.jpg"
        alt=""
        className="h-full w-full object-cover scale-105 liquid-bg-animate dark:hidden"
      />
      <img
        src="/images/liquid-glass-dark.jpg"
        alt=""
        className="hidden h-full w-full object-cover scale-105 liquid-bg-animate dark:block"
      />
      <div className="liquid-orb-1 absolute -top-24 -left-24 h-96 w-96 rounded-full bg-light-primary/25 dark:bg-dark-primary/20 blur-3xl" />
      <div className="liquid-orb-2 absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-light-secondary-container/25 dark:bg-dark-secondary-container/20 blur-3xl" />
      <div className="prism-beam absolute -inset-1/4 pointer-events-none" />
      <div className="aurora-ribbon-a absolute -top-20 left-1/4 h-72 w-[70%] rounded-full bg-gradient-to-r from-light-primary/20 via-light-primary-container/15 to-transparent dark:from-dark-primary/15 dark:via-dark-primary-container/15 blur-2xl" />
      <div className="aurora-ribbon-b absolute -bottom-20 right-1/4 h-72 w-[70%] rounded-full bg-gradient-to-l from-light-secondary-container/20 via-light-primary/15 to-transparent dark:from-dark-secondary-container/15 dark:via-dark-primary/10 blur-2xl" />
    </div>
  );
}
