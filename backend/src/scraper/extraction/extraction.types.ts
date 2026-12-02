import type { ExtractorRuleType } from '@prisma/client';

export interface TransformationSpec {
  type: string;
  [key: string]: unknown;
}

export type ValidationType = 'string' | 'number' | 'date' | 'email' | 'url' | 'boolean';

export interface ValidationSpec {
  type?: ValidationType;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  patternFlags?: string;
  min?: number;
  max?: number;
  enum?: string[];
}

export interface ExtractionRuleInput {
  field: string;
  type: ExtractorRuleType;
  selector: string;
  /** Selecteur CSS limitant la zone de recherche (CSS et REGEX). */
  scope?: string | null;
  attribute?: string | null;
  regexGroup?: number | null;
  transformations?: TransformationSpec[] | null;
  validation?: ValidationSpec | null;
  isRequired?: boolean;
  defaultValue?: string | null;
  isMultiple?: boolean;
  order?: number;
}

export interface PaginationConfig {
  /** Selecteur CSS du lien "page suivante". */
  nextSelector?: string;
  /** Nombre maximal de pages suivies. */
  maxPages?: number;
  /** Expression reguliere : la premiere correspondance devient l URL suivante. */
  urlPattern?: string;
  /** Mode de pagination. */
  mode?: 'link' | 'url-pattern';
}

export interface FollowLinksConfig {
  /** Selecteur CSS des liens a suivre. */
  selector?: string;
  /** Filtre optionnel sur les URLs candidates. */
  urlPattern?: string;
}

export interface ExtractorConfig {
  /** Conteneur repetitif de chaque enregistrement. */
  itemSelector?: string;
  pagination?: PaginationConfig;
  followLinks?: FollowLinksConfig;
  waitFor?: { selector?: string; timeoutMs?: number };
  /** Force le rendu Playwright. */
  dynamic?: boolean;
  /** Champs servant a dedupliquer les enregistrements. */
  dedupeFields?: string[];
  /** Limite d enregistrements extraits par page. */
  limitPerPage?: number;
}

export interface RuleDiagnostic {
  field: string;
  type: ExtractorRuleType;
  matched: number;
  errors: string[];
}

export interface ExtractedItem {
  data: Record<string, unknown>;
  warnings: string[];
}

export interface ExtractionResult {
  items: ExtractedItem[];
  diagnostics: RuleDiagnostic[];
  skippedItems: number;
  links: string[];
  nextPageUrl: string | null;
  pageTitle: string | null;
}
