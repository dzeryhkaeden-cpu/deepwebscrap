const MAX_DEPTH = 5;

/** Aplatit un objet imbrique en colonnes "a.b.c" pour les exports tabulaires. */
export function flattenObject(
  value: unknown,
  prefix = '',
  depth = 0,
  target: Record<string, unknown> = {},
): Record<string, unknown> {
  if (value === undefined) {
    return target;
  }

  if (value === null) {
    if (prefix) target[prefix] = '';
    return target;
  }

  if (depth >= MAX_DEPTH || typeof value !== 'object') {
    if (prefix) {
      target[prefix] = typeof value === 'object' ? JSON.stringify(value) : value;
    }
    return target;
  }

  if (Array.isArray(value)) {
    if (prefix) target[prefix] = JSON.stringify(value);
    return target;
  }

  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    flattenObject(item, prefix ? `${prefix}.${key}` : key, depth + 1, target);
  }

  return target;
}

/** Echappe une valeur pour le format CSV (RFC 4180). */
export function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/["\r\n;,]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsvHeader(columns: string[]): string {
  return `${columns.map(escapeCsvValue).join(',')}\r\n`;
}

export function buildCsvRow(columns: string[], row: Record<string, unknown>): string {
  return `${columns.map((column) => escapeCsvValue(row[column])).join(',')}\r\n`;
}
