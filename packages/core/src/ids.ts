/**
 * Stable, human-readable identifiers.
 * `crypto.randomUUID` exists in every browser we support and in Node 20+.
 */
export function createId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

  return `${prefix}_${uuid.replace(/-/g, '').slice(0, 14)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
