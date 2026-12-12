import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        gold: { DEFAULT: 'rgb(var(--gold-rgb) / <alpha-value>)', light: '#f6dc78', dark: '#c79a22' },
        primary: {
          50: '#fdf8e4', 100: '#f9efc2', 200: '#f3e394', 300: '#ecd061',
          400: '#e8c34d', 500: '#c79a22', 600: '#a97e1a', 700: '#866116',
          800: '#6b4c16', 900: '#593e17', 950: '#2a2004',
        },
        success: { DEFAULT: '#2fbf71', 50: '#f0fdf4', 100: '#dcfce7', 500: '#2fbf71', 600: '#16a34a', 700: '#15803d' },
        warning: { DEFAULT: '#f59e0b', 50: '#fffbeb', 100: '#fef3c7', 500: '#f59e0b', 600: '#d97706' },
        danger: { DEFAULT: '#e5484d', 50: '#fef2f2', 100: '#fee2e2', 500: '#e5484d', 600: '#dc2626' },
        ink: '#17130a',
        canvas: 'var(--canvas)',
        surface: { DEFAULT: 'var(--surface)', 50: '#faf7ee', 100: '#f3eee0', 200: '#e6dfcc', 300: '#d1c9b2', 400: '#a39e90', 500: '#7d7868', 600: '#5b5749', 700: '#3a372d', 800: '#24221b', 900: '#14120e', 950: '#0b0a08' },
        raised: 'var(--raised)',
        muted: 'var(--muted)',
        line: 'var(--line)',
      },
      fontFamily: {
        display: ['Anton', 'Impact', 'Arial Narrow', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        gold: '0 12px 40px -16px rgba(199,154,34,.48)',
        card: '0 1px 3px 0 rgba(0,0,0,.25), 0 1px 2px -1px rgba(0,0,0,.25)',
        glow: '0 0 60px rgba(232,195,77,.28)',
        soft: '0 12px 36px -22px rgba(20,15,3,.28)',
        'card-hover': '0 18px 50px -24px rgba(199,154,34,.5)',
      },
      backgroundImage: {
        'gold-gradient': 'linear-gradient(180deg,#f6dc78,#c79a22)',
      },
      animation: {
        'fade-in': 'fadeIn .3s ease-out',
        'slide-up': 'slideUp .3s ease-out',
        'slide-down': 'slideDown .3s ease-out',
        'scale-in': 'scaleIn .2s ease-out',
        'spin-slow': 'spin 3s linear infinite',
        'spin-slower': 'spin 40s linear infinite',
        'spin-reverse': 'spin 14s linear infinite reverse',
        'pulse-soft': 'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
        bob: 'bob 6s ease-in-out infinite alternate',
        marquee: 'marquee 30s linear infinite',
        breathe: 'breathe 8s ease-in-out infinite alternate',
        float: 'float 8s ease-in-out infinite alternate',
        spark: 'spark 4s ease-in-out infinite',
        shimmer: 'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        slideDown: { from: { opacity: '0', transform: 'translateY(-10px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        scaleIn: { from: { opacity: '0', transform: 'scale(.95)' }, to: { opacity: '1', transform: 'scale(1)' } },
        breathe: { '0%,100%': { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 rgba(232,195,77,0))' }, '50%': { transform: 'scale(1.045)', filter: 'drop-shadow(0 0 16px rgba(232,195,77,.35))' } },
        float: { '0%,100%': { transform: 'translateY(0) rotate(0deg)' }, '50%': { transform: 'translateY(-36px) rotate(14deg)' } },
        bob: { '0%': { transform: 'translateY(-6px)' }, '100%': { transform: 'translateY(8px)' } },
        marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
        pulse: { '50%': { opacity: '.5' } },
        spin: { to: { transform: 'rotate(360deg)' } },
        spark: { '0%,100%': { opacity: '.12', transform: 'scale(.65)' }, '50%': { opacity: '.8', transform: 'scale(1.2)' } },
        shimmer: { from: { backgroundPosition: '-200% 0' }, to: { backgroundPosition: '200% 0' } },
      },
    },
  },
  plugins: [],
};
export default config;
