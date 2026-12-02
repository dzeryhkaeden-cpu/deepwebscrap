import { createHash } from 'node:crypto';

/** Hash SHA-256 hexadecimal d'une chaine. */
export function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** Serialisation JSON stable (ordre des cles) pour deduplication. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`);
  return `{${entries.join(',')}}`;
}

/** Empreinte stable d'un contenu extrait (detection de doublons). */
export function contentFingerprint(data: unknown): string {
  return sha256(stableStringify(data));
}
