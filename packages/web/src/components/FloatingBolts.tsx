'use client';

import { useEffect, useState, type CSSProperties } from 'react';

interface Particle {
  id: number;
  bolt: boolean;
  style: CSSProperties;
}

/** Floating gold bolts and sparks. Put inside a parent that has `relative isolate overflow-hidden`. */
export function FloatingBolts({ count = 18 }: { count?: number }) {
  const [items, setItems] = useState<Particle[]>([]);

  // Generated after mount so server and client HTML match
  useEffect(() => {
    setItems(
      Array.from({ length: count }, (_, i) => {
        const bolt = i % 3 !== 2;
        const size = bolt ? 14 + Math.random() * 20 : 8 + Math.random() * 14;
        return {
          id: i,
          bolt,
          style: {
            '--x': `${Math.random() * 96}%`,
            '--y': `${Math.random() * 90}%`,
            '--s': `${size}px`,
            '--d': `${7 + Math.random() * 9}s`,
            '--delay': `${-Math.random() * 12}s`,
            '--o': (0.3 + Math.random() * 0.5).toFixed(2),
          } as CSSProperties,
        };
      })
    );
  }, [count]);

  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {items.map((p) => (
        <span key={p.id} className={p.bolt ? 'bolt' : 'spark'} style={p.style} />
      ))}
    </div>
  );
}
