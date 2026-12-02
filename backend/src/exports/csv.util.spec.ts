import { buildCsvHeader, buildCsvRow, escapeCsvValue, flattenObject } from './csv.util';

describe('flattenObject', () => {
  it('aplatit les objets imbriques', () => {
    expect(flattenObject({ a: { b: 1, c: 'x' }, d: true })).toEqual({
      'a.b': 1,
      'a.c': 'x',
      d: true,
    });
  });

  it('conserve les tableaux en JSON', () => {
    expect(flattenObject({ tags: ['a', 'b'] })).toEqual({ tags: '["a","b"]' });
  });

  it('gere les valeurs nulles', () => {
    expect(flattenObject({ a: null, b: undefined })).toEqual({ a: '' });
  });

  it('respecte la profondeur maximale', () => {
    const deep = { l1: { l2: { l3: { l4: { l5: { l6: 'trop' } } } } } };
    const flat = flattenObject(deep);
    expect(Object.keys(flat)).toHaveLength(1);
    expect(flat[Object.keys(flat)[0]]).toContain('trop');
  });
});

describe('CSV', () => {
  it('echappe les valeurs contenant separateur, guillemets ou saut de ligne', () => {
    expect(escapeCsvValue('simple')).toBe('simple');
    expect(escapeCsvValue('a,b')).toBe('"a,b"');
    expect(escapeCsvValue('il a dit "oui"')).toBe('"il a dit ""oui"""');
    expect(escapeCsvValue('ligne1\nligne2')).toBe('"ligne1\nligne2"');
    expect(escapeCsvValue(null)).toBe('');
    expect(escapeCsvValue({ a: 1 })).toBe('"{""a"":1}"');
  });

  it('construit un entete et une ligne', () => {
    const columns = ['url', 'data.title'];
    expect(buildCsvHeader(columns)).toBe('url,data.title\r\n');
    expect(buildCsvRow(columns, { url: 'https://a.test', 'data.title': 'Titre' })).toBe(
      'https://a.test,Titre\r\n',
    );
  });
});
