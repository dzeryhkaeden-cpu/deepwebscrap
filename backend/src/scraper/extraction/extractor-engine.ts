import { Injectable } from '@nestjs/common';
import * as cheerio from 'cheerio';
import type { CheerioAPI } from 'cheerio';
import { JSDOM } from 'jsdom';
import type {
  ExtractedItem,
  ExtractionResult,
  ExtractionRuleInput,
  ExtractorConfig,
  RuleDiagnostic,
} from './extraction.types';
import { applyTransformations, TransformationError } from './transformers';
import { isEmptyValue, validateAndCoerce } from './validators';

type ElementNode = ReturnType<CheerioAPI>['0'];

const MAX_DIAGNOSTIC_ERRORS = 5;
const MAX_LINKS_PER_PAGE = 500;

/**
 * Moteur d'extraction configurable.
 *
 * - CSS et XPath pour la localisation des valeurs
 * - expressions regulieres sur le texte de page ou de conteneur
 * - transformations puis validation/coercion
 * - regroupement par conteneur repetitif (itemSelector)
 * - detection des doublons intra-page et decouverte des liens/pagination
 */
@Injectable()
export class ExtractorEngine {
  extract(
    html: string,
    pageUrl: string,
    rules: ExtractionRuleInput[],
    config: ExtractorConfig = {},
  ): ExtractionResult {
    const $ = cheerio.load(html ?? '');
    const diagnostics = new Map<string, RuleDiagnostic>();
    const sortedRules = [...rules].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    for (const rule of sortedRules) {
      diagnostics.set(rule.field, { field: rule.field, type: rule.type, matched: 0, errors: [] });
    }

    const containers: Array<ElementNode | null> = config.itemSelector
      ? ($(config.itemSelector).toArray() as ElementNode[])
      : [null];

    const items: ExtractedItem[] = [];
    const seen = new Set<string>();
    let skippedItems = 0;

    const document = new JSDOM(html ?? '').window.document;

    for (const container of containers) {
      const { data, warnings, valid } = this.extractItem(
        $,
        document,
        container,
        pageUrl,
        sortedRules,
        diagnostics,
        html,
      );

      if (!valid) {
        skippedItems += 1;
        continue;
      }

      if (Object.keys(data).length === 0) {
        skippedItems += 1;
        continue;
      }

      const dedupeKey = this.dedupeKey(data, config.dedupeFields);
      if (dedupeKey) {
        if (seen.has(dedupeKey)) {
          skippedItems += 1;
          continue;
        }
        seen.add(dedupeKey);
      }

      items.push({ data, warnings });
      if (config.limitPerPage && items.length >= config.limitPerPage) break;
    }

    return {
      items,
      diagnostics: Array.from(diagnostics.values()),
      skippedItems,
      links: config.followLinks?.selector
        ? this.collectLinks($, pageUrl, config.followLinks.selector, config.followLinks.urlPattern)
        : [],
      nextPageUrl: this.findNextPage($, html, pageUrl, config),
      pageTitle: $('title').first().text().trim() || null,
    };
  }

  /** Extrait un enregistrement (une page entiere ou un conteneur). */
  private extractItem(
    $: CheerioAPI,
    document: unknown,
    container: ElementNode | null,
    pageUrl: string,
    rules: ExtractionRuleInput[],
    diagnostics: Map<string, RuleDiagnostic>,
    html: string,
  ): { data: Record<string, unknown>; warnings: string[]; valid: boolean } {
    const data: Record<string, unknown> = {};
    const warnings: string[] = [];
    let valid = true;

    for (const rule of rules) {
      const diagnostic = diagnostics.get(rule.field);
      let rawValues: string[] = [];

      try {
        // XPath s'evalue dans le document complet ou dans le conteneur serialise
        const containerHtml =
          rule.type === 'XPATH' && container ? ($.html(container) as string) : undefined;
        rawValues = this.rawValues($, document, container, rule, pageUrl, html, containerHtml);
      } catch (error) {
        const message =
          error instanceof TransformationError
            ? error.message
            : `erreur de selection : ${(error as Error).message}`;
        if (diagnostic && diagnostic.errors.length < MAX_DIAGNOSTIC_ERRORS) {
          diagnostic.errors.push(message);
        }
        if (rule.isRequired) {
          warnings.push(`${rule.field} : ${message}`);
          valid = false;
        }
        continue;
      }

      if (diagnostic) diagnostic.matched += rawValues.length;
      rawValues = rawValues.filter((value) => !isEmptyValue(value));

      if (rawValues.length === 0) {
        if (rule.defaultValue !== null && rule.defaultValue !== undefined) {
          rawValues = [rule.defaultValue];
        } else if (rule.isRequired) {
          warnings.push(`${rule.field} : aucun element correspondant`);
          if (diagnostic && diagnostic.errors.length < MAX_DIAGNOSTIC_ERRORS) {
            diagnostic.errors.push('aucun element correspondant');
          }
          valid = false;
          continue;
        } else {
          continue;
        }
      }

      const values: unknown[] = [];
      for (const raw of rawValues) {
        try {
          const transformed = applyTransformations(raw, rule.transformations, { baseUrl: pageUrl });
          const outcome = validateAndCoerce(transformed, rule.validation, rule.isRequired ?? false);

          if (!outcome.ok) {
            if (diagnostic) {
              for (const error of outcome.errors) {
                if (diagnostic.errors.length < MAX_DIAGNOSTIC_ERRORS) {
                  diagnostic.errors.push(`${rule.field} : ${error}`);
                }
              }
            }
            if (rule.isRequired) {
              warnings.push(`${rule.field} : ${outcome.errors.join(', ')}`);
              valid = false;
            }
            continue;
          }

          if (!isEmptyValue(outcome.value)) values.push(outcome.value);
        } catch (error) {
          const message =
            error instanceof TransformationError
              ? error.message
              : `transformation impossible : ${(error as Error).message}`;
          if (diagnostic && diagnostic.errors.length < MAX_DIAGNOSTIC_ERRORS) {
            diagnostic.errors.push(message);
          }
          if (rule.isRequired) {
            warnings.push(`${rule.field} : ${message}`);
            valid = false;
          }
        }
      }

      if (rule.isMultiple) {
        if (values.length > 0) data[rule.field] = values;
      } else if (values.length > 0) {
        data[rule.field] = values[0];
      }
    }

    return { data, warnings, valid };
  }

  /** Recupere les valeurs brutes d'une regle. */
  private rawValues(
    $: CheerioAPI,
    document: unknown,
    container: ElementNode | null,
    rule: ExtractionRuleInput,
    pageUrl: string,
    html: string,
    containerHtml?: string,
  ): string[] {
    switch (rule.type) {
      case 'CSS':
        return this.cssValues($, container, rule, pageUrl);
      case 'XPATH':
        return this.xpathValues(document, rule, pageUrl, containerHtml);
      case 'REGEX':
        return this.regexValues($, container, rule, html);
      default:
        throw new Error(`Type de regle non supporte : ${String(rule.type)}`);
    }
  }

  private cssValues(
    $: CheerioAPI,
    container: ElementNode | null,
    rule: ExtractionRuleInput,
    pageUrl: string,
  ): string[] {
    let root = container ? $(container) : $('html');
    if (!root.length) root = $('html');

    if (rule.scope) {
      const scopeRoot = container ? root.find(rule.scope).first() : $(rule.scope).first();
      if (!scopeRoot.length) return [];
      root = scopeRoot;
    }

    const selection = root.find(rule.selector);
    const nodes = selection.length > 0 ? selection.toArray() : [];

    return nodes
      .map((node) => this.readNodeValue($, node as ElementNode, rule.attribute ?? null, pageUrl))
      .filter((value): value is string => value !== null);
  }

  private readNodeValue(
    $: CheerioAPI,
    node: ElementNode,
    attribute: string | null,
    pageUrl: string,
  ): string | null {
    const element = $(node);

    if (!attribute || attribute === 'text') {
      return element.text();
    }
    if (attribute === 'html' || attribute === 'innerHtml') {
      return element.html() ?? '';
    }

    const raw = element.attr(attribute);
    if (raw === undefined) return null;

    if (['href', 'src', 'action', 'data-href'].includes(attribute)) {
      return this.resolveUrl(raw, pageUrl);
    }
    return raw;
  }

  private xpathValues(
    document: unknown,
    rule: ExtractionRuleInput,
    pageUrl: string,
    containerHtml?: string,
  ): string[] {
    const scope = (containerHtml
      ? new JSDOM(containerHtml).window.document
      : document) as Document | null;
    if (!scope) return [];

    let snapshot: XPathResult;
    try {
      // jsdom expose l'evaluation XPath DOM Level 3 (namespace HTML gere)
      snapshot = scope.evaluate(
        rule.selector,
        scope,
        null,
        7 /* ORDERED_NODE_SNAPSHOT_TYPE */,
        null,
      );
    } catch (error) {
      throw new Error(`XPath invalide : ${(error as Error).message}`);
    }

    const values: string[] = [];
    for (let index = 0; index < snapshot.snapshotLength; index += 1) {
      const node = snapshot.snapshotItem(index) as {
        nodeType?: number;
        textContent?: string | null;
        nodeValue?: string | null;
        getAttribute?: (name: string) => string | null;
      } | null;

      if (!node) continue;

      // Noeud attribut (ex: //a/@href)
      if (node.nodeType === 2) {
        const attribute = node.nodeValue ?? '';
        if (attribute.length === 0) continue;
        values.push(
          rule.attribute && ['href', 'src', 'action'].includes(rule.attribute)
            ? this.resolveUrl(attribute, pageUrl)
            : attribute,
        );
        continue;
      }

      // Noeud texte (ex: //h2/a/text())
      if (node.nodeType === 3) {
        const text = node.nodeValue ?? '';
        if (text.trim().length > 0) values.push(text);
        continue;
      }

      if (rule.attribute && rule.attribute !== 'text') {
        const attribute = node.getAttribute?.(rule.attribute) ?? null;
        if (attribute === null) continue;
        values.push(
          ['href', 'src', 'action'].includes(rule.attribute)
            ? this.resolveUrl(attribute, pageUrl)
            : attribute,
        );
        continue;
      }

      const text = node.textContent ?? '';
      if (text.length > 0) values.push(text);
    }

    return values;
  }

  private regexValues(
    $: CheerioAPI,
    container: ElementNode | null,
    rule: ExtractionRuleInput,
    html: string,
  ): string[] {
    let source: string;

    if (rule.scope) {
      const scopeRoot = container ? $(container).find(rule.scope).first() : $(rule.scope).first();
      source = scopeRoot.length ? scopeRoot.text() : '';
    } else if (container) {
      source = $(container).text();
    } else {
      source = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
    }

    const group = rule.regexGroup ?? 1;
    let pattern: RegExp;
    try {
      pattern = new RegExp(rule.selector, rule.isMultiple ? 'g' : '');
    } catch (error) {
      throw new Error(`Expression reguliere invalide : ${(error as Error).message}`);
    }

    if (rule.isMultiple) {
      return Array.from(source.matchAll(pattern))
        .map((match) => match[group] ?? match[0] ?? '')
        .filter((value) => value.length > 0);
    }

    const match = pattern.exec(source);
    if (!match) return [];
    const value = match[group] ?? match[0] ?? '';
    return value.length > 0 ? [value] : [];
  }

  private resolveUrl(candidate: string, baseUrl: string): string {
    const trimmed = candidate.trim();
    if (trimmed.length === 0) return trimmed;
    try {
      return new URL(trimmed, baseUrl).toString();
    } catch {
      return trimmed;
    }
  }

  private collectLinks(
    $: CheerioAPI,
    pageUrl: string,
    selector: string,
    urlPattern?: string,
  ): string[] {
    let filter: RegExp | null = null;
    if (urlPattern) {
      try {
        filter = new RegExp(urlPattern);
      } catch {
        filter = null;
      }
    }

    const links = new Set<string>();
    for (const node of $(selector).toArray()) {
      const href = $(node as ElementNode).attr('href');
      if (!href) continue;
      const absolute = this.resolveUrl(href, pageUrl);
      if (!/^https?:\/\//i.test(absolute)) continue;
      if (filter && !filter.test(absolute)) continue;
      links.add(absolute);
      if (links.size >= MAX_LINKS_PER_PAGE) break;
    }

    return Array.from(links);
  }

  private findNextPage(
    $: CheerioAPI,
    html: string,
    pageUrl: string,
    config: ExtractorConfig,
  ): string | null {
    const pagination = config.pagination;
    if (!pagination) return null;

    if (pagination.nextSelector) {
      const node = $(pagination.nextSelector).first();
      const href = node.attr('href');
      if (href) return this.resolveUrl(href, pageUrl);
      return null;
    }

    if (pagination.urlPattern) {
      try {
        const pattern = new RegExp(pagination.urlPattern, 'i');
        const match = pattern.exec(html);
        if (!match) return null;
        const candidate = this.resolveUrl(match[1] ?? match[0], pageUrl);
        return candidate === pageUrl ? null : candidate;
      } catch {
        return null;
      }
    }

    return null;
  }

  private dedupeKey(data: Record<string, unknown>, fields?: string[]): string | null {
    const keys = fields && fields.length > 0 ? fields : null;
    if (!keys) return null;

    const parts = keys
      .map((field) => {
        const value = data[field];
        return value === undefined || value === null ? '' : String(value);
      })
      .filter((part) => part.length > 0);

    return parts.length > 0 ? parts.join('|') : null;
  }
}
