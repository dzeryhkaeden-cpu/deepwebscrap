import type { ExtractorRule } from '@prisma/client';
import type { ExtractionRuleInput } from './extraction.types';

/** Convertit les regles persistees en configuration du moteur d'extraction. */
export function toEngineRules(rules: ExtractorRule[]): ExtractionRuleInput[] {
  return rules
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((rule) => ({
      field: rule.field,
      type: rule.type,
      selector: rule.selector,
      scope: rule.scope,
      attribute: rule.attribute,
      regexGroup: rule.regexGroup,
      transformations: (rule.transformations as ExtractionRuleInput['transformations']) ?? null,
      validation: (rule.validation as ExtractionRuleInput['validation']) ?? null,
      isRequired: rule.isRequired,
      defaultValue: rule.defaultValue,
      isMultiple: rule.isMultiple,
      order: rule.order,
    }));
}
