export interface SiteAnalysis {
  dynamic: boolean;
  confidence: 'low' | 'medium' | 'high';
  reasons: string[];
  textLength: number;
  scriptCount: number;
}

const SPA_MARKERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /__NEXT_DATA__/, label: 'bundle Next.js' },
  { pattern: /__NUXT__|__nuxt/, label: 'bundle Nuxt' },
  { pattern: /ng-version=|ng-app=/, label: 'application Angular' },
  { pattern: /data-reactroot|react-root/, label: 'application React' },
  { pattern: /<div[^>]+id=["']root["'][^>]*>\s*<\/div>/i, label: 'conteneur SPA vide (#root)' },
  { pattern: /<div[^>]+id=["']app["'][^>]*>\s*<\/div>/i, label: 'conteneur SPA vide (#app)' },
  { pattern: /enable javascript|activer javascript|javascript is required/i, label: 'message "JavaScript requis"' },
  { pattern: /<script[^>]+src=["'][^"']*(?:chunk|main|app|bundle)\.[a-z0-9]+\.js/i, label: 'scripts applicatifs' },
];

/** Detection heuristique d'un site rendu cote client (SPA). */
export class SiteAnalyzer {
  static analyze(html: string): SiteAnalysis {
    const content = html ?? '';
    const textOnly = content
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const scriptCount = (content.match(/<script\b/gi) ?? []).length;
    const textLength = textOnly.length;
    const reasons: string[] = [];
    let score = 0;

    for (const marker of SPA_MARKERS) {
      if (marker.pattern.test(content)) {
        reasons.push(marker.label);
        score += 2;
      }
    }

    if (textLength < 500 && content.length > 5000) {
      reasons.push('contenu textuel tres faible malgre une page volumineuse');
      score += 2;
    }

    if (scriptCount >= 10 && textLength < 2000) {
      reasons.push(`nombre eleve de scripts (${scriptCount}) sans contenu statique`);
      score += 1;
    }

    const dynamic = score >= 2;
    const confidence = score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low';

    return { dynamic, confidence, reasons, textLength, scriptCount };
  }
}
