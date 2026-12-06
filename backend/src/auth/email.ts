export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailMatches(email: string) {
  return { equals: normalizeEmail(email), mode: 'insensitive' as const };
}
