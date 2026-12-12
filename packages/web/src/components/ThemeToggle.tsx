'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useStore } from '@/lib/store';

export function ThemeToggle() {
  const theme = useStore((state) => state.theme);
  const setTheme = useStore((state) => state.setTheme);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, [theme]);

  function toggleTheme() {
    const nextIsDark = !document.documentElement.classList.contains('dark');
    setTheme(nextIsDark ? 'dark' : 'light');
    setIsDark(nextIsDark);
  }

  return (
    <button type="button" onClick={toggleTheme} className="theme-toggle" aria-label="Toggle light and dark theme">
      {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}