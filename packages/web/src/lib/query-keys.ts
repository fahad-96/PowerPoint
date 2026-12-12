export const keys = {
  items: (params?: object) => ['items', params] as const,
  customers: (params?: object) => ['customers', params] as const,
  suppliers: (params?: object) => ['suppliers', params] as const,
  sales: (params?: object) => ['sales', params] as const,
  sale: (id: string) => ['sales', id] as const,
  purchases: (params?: object) => ['purchases', params] as const,
  purchase: (id: string) => ['purchases', id] as const,
  payments: (params?: object) => ['payments', params] as const,
  expenses: (params?: object) => ['expenses', params] as const,
  users: ['users'] as const,
  shop: ['shop'] as const,
};
