/** Normalize multiword search so each word can match any searchable field. */
export function searchTokens(value?: string): string[] {
  return (value || '').normalize('NFKC').trim().split(/\s+/u).filter(Boolean);
}

/** Prisma's MongoDB connector maps mode: insensitive to case-insensitive regex matching. */
export function insensitiveContains(field: string, token: string): Record<string, { contains: string; mode: 'insensitive' }> {
  return { [field]: { contains: token, mode: 'insensitive' } };
}

export function tokenSearchClauses(fields: string[], value?: string): Array<{ OR: Record<string, unknown>[] }> {
  return searchTokens(value).map((token) => ({ OR: fields.map((field) => insensitiveContains(field, token)) }));
}
