import type { ValidationSpec } from './extraction.types';

export interface ValidationOutcome {
  ok: boolean;
  errors: string[];
  value: unknown;
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;

export const isEmptyValue = (value: unknown): boolean => {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
};

/**
 * Valide une valeur extraite et la convertit vers son type cible.
 * Ne leve jamais d'exception : renvoie un resultat exploitable.
 */
export function validateAndCoerce(
  input: unknown,
  spec: ValidationSpec | null | undefined,
  isRequired = false,
): ValidationOutcome {
  const errors: string[] = [];

  if (isEmptyValue(input)) {
    if (isRequired) {
      return { ok: false, errors: ['valeur obligatoire manquante'], value: null };
    }
    return { ok: true, errors, value: null };
  }

  if (Array.isArray(input)) {
    // Les champs multiples sont valides element par element
    const results = input.map((item) => validateAndCoerce(item, spec, false));
    errors.push(...results.flatMap((result) => result.errors));
    return {
      ok: errors.length === 0,
      errors,
      value: results.map((result) => result.value).filter((item) => item !== null),
    };
  }

  let value: unknown = input;

  if (spec?.type) {
    switch (spec.type) {
      case 'string': {
        value = typeof value === 'string' ? value : String(value);
        break;
      }
      case 'number': {
        const normalized =
          typeof value === 'number'
            ? value
            : Number(String(value).replace(/\s|\u00a0/g, '').replace(',', '.'));
        if (!Number.isFinite(normalized)) errors.push('nombre attendu');
        else value = normalized;
        break;
      }
      case 'date': {
        const timestamp = value instanceof Date ? value.getTime() : Date.parse(String(value));
        if (Number.isNaN(timestamp)) errors.push('date invalide');
        else value = new Date(timestamp).toISOString();
        break;
      }
      case 'email': {
        const text = String(value).trim();
        if (!EMAIL_PATTERN.test(text)) errors.push('email invalide');
        else value = text.toLowerCase();
        break;
      }
      case 'url': {
        try {
          value = new URL(String(value).trim()).toString();
        } catch {
          errors.push('URL invalide');
        }
        break;
      }
      case 'boolean': {
        const text = String(value).trim().toLowerCase();
        if (['true', '1', 'yes', 'oui', 'on'].includes(text)) value = true;
        else if (['false', '0', 'no', 'non', 'off'].includes(text)) value = false;
        else errors.push('booleen attendu');
        break;
      }
      default:
        break;
    }
  }

  const text = typeof value === 'string' ? value : String(value);

  if (spec?.minLength !== undefined && text.length < spec.minLength) {
    errors.push(`longueur minimale ${spec.minLength} non atteinte`);
  }
  if (spec?.maxLength !== undefined && text.length > spec.maxLength) {
    errors.push(`longueur maximale ${spec.maxLength} depassee`);
  }
  if (spec?.min !== undefined && typeof value === 'number' && value < spec.min) {
    errors.push(`valeur inferieure au minimum ${spec.min}`);
  }
  if (spec?.max !== undefined && typeof value === 'number' && value > spec.max) {
    errors.push(`valeur superieure au maximum ${spec.max}`);
  }
  if (spec?.pattern) {
    try {
      const pattern = new RegExp(spec.pattern, spec.patternFlags ?? '');
      if (!pattern.test(text)) errors.push('motif non respecte');
    } catch {
      errors.push('expression reguliere de validation invalide');
    }
  }
  if (spec?.enum && !spec.enum.includes(String(value))) {
    errors.push(`valeur hors liste autorisee (${spec.enum.join(', ')})`);
  }

  return { ok: errors.length === 0, errors, value };
}
