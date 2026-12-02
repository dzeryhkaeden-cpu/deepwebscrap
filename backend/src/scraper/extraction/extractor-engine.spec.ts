import { ExtractorEngine } from './extractor-engine';
import type { ExtractionRuleInput } from './extraction.types';

const PAGE_URL = 'http://site.test/blog';

const HTML = `
<html>
  <head><title>Blog technique</title></head>
  <body>
    <article class="post">
      <h2><a href="/articles/premier"> Premier  article </a></h2>
      <span class="price">1 234,50 EUR</span>
      <span class="ref">REF-1042</span>
      <span class="tag">typescript</span>
      <span class="tag">scraping</span>
    </article>
    <article class="post">
      <h2><a href="/articles/second">Second article</a></h2>
      <span class="price">99 EUR</span>
      <span class="ref">REF-1043</span>
    </article>
    <a class="next" href="/page/2">Suivant</a>
    <a class="cat" href="/categorie/a">A</a>
  </body>
</html>
`;

const RULES: ExtractionRuleInput[] = [
  {
    field: 'title',
    type: 'CSS',
    selector: 'h2 a',
    transformations: [{ type: 'collapseWhitespace' }],
    isRequired: true,
  },
  { field: 'url', type: 'CSS', selector: 'h2 a', attribute: 'href' },
  {
    field: 'price',
    type: 'CSS',
    selector: '.price',
    transformations: [
      { type: 'replace', pattern: 'EUR', replacement: '' },
      { type: 'number' },
    ],
    validation: { type: 'number', min: 0 },
  },
  { field: 'reference', type: 'REGEX', selector: 'REF-(\\d+)', scope: '.ref' },
  {
    field: 'xpathTitle',
    type: 'XPATH',
    selector: '//h2/a/text()',
    transformations: [{ type: 'collapseWhitespace' }],
  },
  { field: 'tags', type: 'CSS', selector: '.tag', isMultiple: true },
];

describe('ExtractorEngine', () => {
  const engine = new ExtractorEngine();

  it('extrait CSS, XPath et regex par conteneur', () => {
    const result = engine.extract(HTML, PAGE_URL, RULES, {
      itemSelector: 'article.post',
      pagination: { nextSelector: 'a.next' },
      followLinks: { selector: 'a.cat' },
    });

    expect(result.items).toHaveLength(2);

    const [first, second] = result.items.map((item) => item.data);
    expect(first.title).toBe('Premier article');
    expect(first.url).toBe('http://site.test/articles/premier');
    expect(first.price).toBe(1234.5);
    expect(first.reference).toBe('1042');
    expect(first.xpathTitle).toBe('Premier article');
    expect(first.tags).toEqual(['typescript', 'scraping']);

    expect(second.title).toBe('Second article');
    expect(second.price).toBe(99);

    expect(result.pageTitle).toBe('Blog technique');
    expect(result.nextPageUrl).toBe('http://site.test/page/2');
    expect(result.links).toEqual(['http://site.test/categorie/a']);
  });

  it('extrait une page entiere sans itemSelector', () => {
    const result = engine.extract(HTML, PAGE_URL, [
      { field: 'title', type: 'CSS', selector: 'h2 a' },
      { field: 'allPrices', type: 'CSS', selector: '.price', isMultiple: true },
      { field: 'count', type: 'REGEX', selector: 'REF-(\\d+)' },
    ]);

    expect(result.items).toHaveLength(1);
    expect(result.items[0].data.title).toContain('Premier');
    expect(result.items[0].data.allPrices).toHaveLength(2);
    expect(result.items[0].data.count).toBe('1042');
  });

  it('rejette un enregistrement dont un champ obligatoire manque', () => {
    const result = engine.extract(HTML, PAGE_URL, [
      { field: 'title', type: 'CSS', selector: 'h2 a' },
      { field: 'auteur', type: 'CSS', selector: '.auteur', isRequired: true },
    ], { itemSelector: 'article.post' });

    expect(result.items).toHaveLength(0);
    expect(result.skippedItems).toBe(2);

    const diagnostic = result.diagnostics.find((item) => item.field === 'auteur');
    expect(diagnostic?.errors.length).toBeGreaterThan(0);
  });

  it('applique les valeurs par defaut et les champs optionnels', () => {
    const result = engine.extract(HTML, PAGE_URL, [
      { field: 'title', type: 'CSS', selector: 'h2 a' },
      { field: 'statut', type: 'CSS', selector: '.absent', defaultValue: 'inconnu' },
      { field: 'absent', type: 'CSS', selector: '.absent' },
    ], { itemSelector: 'article.post', limitPerPage: 1 });

    expect(result.items[0].data.statut).toBe('inconnu');
    expect(result.items[0].data.absent).toBeUndefined();
  });

  it('deduplique les enregistrements sur les champs configures', () => {
    const duplicated = `${HTML}<article class="post"><h2><a href="/articles/premier">Doublon</a></h2></article>`;

    const result = engine.extract(duplicated, PAGE_URL, RULES, {
      itemSelector: 'article.post',
      dedupeFields: ['url'],
    });

    expect(result.items).toHaveLength(2);
    expect(result.skippedItems).toBe(1);
  });

  it('signale une expression XPath invalide sans casser la page', () => {
    const result = engine.extract(HTML, PAGE_URL, [
      { field: 'title', type: 'CSS', selector: 'h2 a' },
      { field: 'bad', type: 'XPATH', selector: '///[' },
    ], { itemSelector: 'article.post', limitPerPage: 1 });

    expect(result.items).toHaveLength(1);
    expect(result.diagnostics.find((item) => item.field === 'bad')?.errors.length).toBeGreaterThan(0);
  });

  it('normalise et valide les types (nombre, date, email, url)', () => {
    const html = `
      <div class="item">
        <span class="n">1 234,5</span>
        <span class="d">2026-03-04T10:00:00Z</span>
        <span class="m">Contact@Example.COM</span>
        <span class="u">/chemin/relatif</span>
        <span class="b">oui</span>
      </div>`;

    const result = engine.extract(html, PAGE_URL, [
      { field: 'n', type: 'CSS', selector: '.n', transformations: [{ type: 'number' }] },
      { field: 'd', type: 'CSS', selector: '.d', transformations: [{ type: 'date' }] },
      { field: 'm', type: 'CSS', selector: '.m', validation: { type: 'email' } },
      {
        field: 'u',
        type: 'CSS',
        selector: '.u',
        transformations: [{ type: 'url', base: PAGE_URL }],
        validation: { type: 'url' },
      },
      { field: 'b', type: 'CSS', selector: '.b', transformations: [{ type: 'boolean' }] },
    ]);

    expect(result.items[0].data).toEqual({
      n: 1234.5,
      d: '2026-03-04T10:00:00.000Z',
      m: 'contact@example.com',
      u: 'http://site.test/chemin/relatif',
      b: true,
    });
  });

  it('gere une page vide sans erreur', () => {
    const result = engine.extract('', PAGE_URL, RULES);
    expect(result.items).toHaveLength(0);
    expect(result.pageTitle).toBeNull();
  });
});
