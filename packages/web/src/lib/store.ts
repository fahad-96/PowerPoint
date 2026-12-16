'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppNotification, Shop, User } from './types';
import type { BillLine } from './utils';

export type Theme = 'light' | 'dark' | 'system';
export type DesignTheme = 'classic' | 'neumorphism' | 'glassmorphism' | 'minimalism' | 'liquid-glass' | 'spatial-ui';
interface StoreState {
  token: string | null; user: User | null; shop: Shop | null;
  setAuth: (token: string, user: User, shop: Shop) => void;
  updateUser: (user: User) => void; updateShop: (shop: Shop) => void; logout: () => void;
  theme: Theme; setTheme: (theme: Theme) => void;
  designTheme: DesignTheme; setDesignTheme: (theme: DesignTheme) => void;
  sidebarOpen: boolean; setSidebarOpen: (open: boolean) => void;
  cart: BillLine[]; cartCustomerId: string;
  setCart: (cart: BillLine[]) => void; setCartCustomerId: (id: string) => void; clearCart: () => void;
  notifications: AppNotification[];
  notify: (notification: Omit<AppNotification, 'id' | 'createdAt'>) => void;
  dismissNotification: (id: string) => void;
}
export const useStore = create<StoreState>()(persist((set) => ({
  token: null, user: null, shop: null,
  setAuth: (token, user, shop) => set({ token, user, shop }),
  updateUser: (user) => set({ user }), updateShop: (shop) => set({ shop }),
  logout: () => set({ token: null, user: null, shop: null, cart: [], cartCustomerId: '' }),
  theme: 'light', setTheme: (theme) => set({ theme }),
  designTheme: 'liquid-glass', setDesignTheme: (designTheme) => set({ designTheme }),
  sidebarOpen: false, setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  cart: [], cartCustomerId: '', setCart: (cart) => set({ cart }), setCartCustomerId: (cartCustomerId) => set({ cartCustomerId }),
  clearCart: () => set({ cart: [], cartCustomerId: '' }),
  notifications: [],
  notify: (notification) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    set((state) => ({ notifications: [...state.notifications.slice(-3), { ...notification, id, createdAt: Date.now() }] }));
    if (typeof window !== 'undefined') window.setTimeout(() => set((state) => ({ notifications: state.notifications.filter((item) => item.id !== id) })), 5000);
  },
  dismissNotification: (id) => set((state) => ({ notifications: state.notifications.filter((item) => item.id !== id) })),
}), {
  name: 'electric-shop-store',
  partialize: (state) => ({ user: state.user, shop: state.shop, theme: state.theme, designTheme: state.designTheme, cart: state.cart, cartCustomerId: state.cartCustomerId }),
}));
