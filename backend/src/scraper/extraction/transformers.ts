import type { TransformationSpec } from './extraction.types';

export type Scalar = string | number | boolean | null;

const asString = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
};

const stripHtmlTags = (value: string): string =>
  value
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

const decodeHtmlEntities = (value: string): string =>
  value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

type Transformer = (value: Scalar, args: Record<string, unknown>) => Scalar;

const TRANSFORMERS: Record<string, Transformer> = {
  trim: (value) => asString(value).trim(),

  collapseWhitespace: (value) => asString(value).replace(/\s+/g, ' ').trim(),

  lowercase: (value) => asString(value).toLowerCase(),

  uppercase: (value) => asString(value).toUpperCase(),

  capitalize: (value) => {
    const text = asString(value);
    return text.length === 0 ? text : text.charAt(0).toUpperCase() + text.slice(1);
  },

  stripHtml: (value) => decodeHtmlEntities(stripHtmlTags(asString(value))).replace(/\s+/g, ' ').trim(),

  decodeEntities: (value) => decodeHtmlEntities(asString(value)),

  number: (value, args) => {
    const text = asString(value)
      .replace(/\s|\u00a0/g, '')
      .replace(/,/g, '.')
      .replace(/[^\d.\-+eE]/g, '');
    if (text.length === 0) return null;
    const parsed = Number(text);
    if (!Number.isFinite(parsed)) return null;
    const decimals = typeof args.decimals === 'number' ? args.decimals : undefined;
    return decimals !== undefined ? Number(parsed.toFixed(decimals)) : parsed;
  },

  integer: (value) => {
    const match = asString(value).replace(/\s/g, '').match(/-?\d+/);
    if (!match) return null;
    return Number.parseInt(match[0], 10);
  },

  boolean: (value) => {
    const text = asString(value).trim().toLowerCase();
    if (['true', '1', 'yes', 'oui', 'vrai', 'on'].includes(text)) return true;
    if (['false', '0', 'no', 'non', 'faux', 'off', ''].includes(text)) return false;
    return null;
  },

  date: (value) => {
    const text = asString(value).trim();
    if (text.length === 0) return null;
    const timestamp = Date.parse(text);
    return Number.isNaN(timestamp) ? null : new Date(timestamp).toISOString();
  },

  replace: (value, args) => {
    const pattern = asString(args.pattern);
    if (pattern.length === 0) return value;
    const flags = asString(args.flags) || 'g';
    try {
      return asString(value).replace(new RegExp(pattern, flags), asString(args.replacement));
    } catch {
      return value;
    }
  },

  split: (value, args) => {
    const separator = asString(args.separator) || ',';
    return asString(value)
      .split(separator)
      .map((part) => part.trim())
      .filter((part) => part.length > 0)
      .join(typeof args.join === 'string' ? args.join : ' | ');
  },

  join: (value, args) => asString(value),

  slug: (value) =>
    asString(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, ''),

  truncate: (value, args) => {
    const max = typeof args.max === 'number' ? args.max : 200;
    const text = asString(value);
    return text.length > max ? `${text.slice(0, max)}...` : text;
  },

  prefix: (value, args) => `${asString(args.value)}${asString(value)}`,

  suffix: (value, args) => `${asString(value)}${asString(args.value)}`,

  url: (value, args) => {
    const text = asString(value).trim();
    if (text.length === 0) return null;
    try {
      const base = typeof args.base === 'string' ? args.base : undefined;
      return new URL(text, base).toString();
    } catch {
      return null;
    }
  },
};

export const SUPPORTED_TRANSFORMATIONS = Object.keys(TRANSFORMERS);

export class TransformationError extends Error {
  constructor(
    message: string,
    readonly transformation: string,
  ) {
    super(message);
    this.name = 'TransformationError';
  }
}

/** Applique une sequence de transformations a une valeur extraite. */
export function applyTransformations(
  input: unknown,
  transformations: TransformationSpec[] | null | undefined,
  context: { baseUrl?: string } = {},
): unknown {
  if (!transformations || transformations.length === 0) return input;

  let value: unknown = input;

  for (const spec of transformations) {
    if (!spec || typeof spec.type !== 'string') continue;
    const transformer = TRANSFORMERS[spec.type];
    if (!transformer) {
      throw new TransformationError(`Transformation inconnue : ${spec.type}`, spec.type);
    }

    const args: Record<string, unknown> = { ...spec, base: spec.base ?? context.baseUrl };
    if (Array.isArray(value)) {
      value = value.map((item) => transformer(item as Scalar, args));
    } else {
      value = transformer(value as Scalar, args);
    }
  }

  return value;
}
