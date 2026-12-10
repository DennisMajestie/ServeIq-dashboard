import { describe, expect, it } from 'vitest';
import {
  checkRow,
  emptyDraft,
  matchPhotos,
  parseMenuCsv,
  parseNaira,
  photoKey,
  splitCsv,
  templateCsv,
} from './menu-csv';

describe('menu CSV', () => {
  it('splits quoted cells, escaped quotes, CRLF and a BOM', () => {
    const rows = splitCsv('\uFEFFname,category\r\n"Rice, fried","Chef\'s ""special"""\r\n\r\n');
    expect(rows).toEqual([
      ['name', 'category'],
      ['Rice, fried', 'Chef\'s "special"'],
    ]);
  });

  it('reads its own template back as two valid rows', () => {
    const parsed = parseMenuCsv(templateCsv());
    expect(parsed.problems).toEqual([]);
    expect(parsed.rows.map((r) => r.name)).toEqual(['Jollof Rice', 'Heineken']);
    const [jollof, heineken] = parsed.rows.map((r) => checkRow(r).value);
    expect(jollof).toEqual({
      name: 'Jollof Rice',
      category: 'Main Course',
      priceKobo: 350000,
      unit: 'Plate',
      prepType: 'cook',
      costPriceKobo: 180000,
    });
    expect(heineken).toMatchObject({
      priceKobo: 150000,
      prepType: 'instant',
      trackStock: true,
      quantityInStock: 48,
      reorderLevel: 12,
      barcode: '8712000025649',
    });
  });

  it('accepts friendly headers in any order and reports missing required columns', () => {
    const ok = parseMenuCsv('Price (₦),Item Name,Unit,Category\n"₦1,500",Suya,Stick,Grill\n');
    expect(ok.rows[0]).toMatchObject({ name: 'Suya', price: '₦1,500', unit: 'Stick' });
    expect(checkRow(ok.rows[0]).value?.priceKobo).toBe(150000);

    const bad = parseMenuCsv('name,price\nSuya,1500\n');
    expect(bad.rows).toEqual([]);
    expect(bad.problems[0]).toContain('Missing required columns: category, unit');
  });

  it('records the spreadsheet line number for each row', () => {
    const parsed = parseMenuCsv('name,category,price,unit\nA,B,1,C\nD,E,2,F\n');
    expect(parsed.rows.map((r) => r.line)).toEqual([2, 3]);
  });

  it('explains every problem in a row', () => {
    const draft = {
      ...emptyDraft(5),
      name: 'Suya',
      price: 'abc',
      prepType: 'grill',
      quantityInStock: '2.5',
      trackStock: 'maybe',
    };
    const check = checkRow(draft);
    expect(check.value).toBeNull();
    expect(check.errors).toEqual([
      'Category is required.',
      'Unit is required.',
      'Price "abc" is not a number.',
      'Prep type "grill" must be "cook" or "instant".',
      'Stock quantity "2.5" must be a whole number.',
      'Track stock "maybe" must be yes or no.',
    ]);
  });

  it('turns stock tracking on when a quantity is given, unless the row says no', () => {
    const base = { ...emptyDraft(2), name: 'Coke', category: 'Drinks', price: '500', unit: 'Can' };
    expect(checkRow({ ...base, quantityInStock: '24' }).value?.trackStock).toBe(true);
    expect(checkRow({ ...base, quantityInStock: '24', trackStock: 'no' }).value?.trackStock).toBe(
      false,
    );
    expect(checkRow(base).value?.trackStock).toBeUndefined();
  });

  it('converts naira to integer kobo without float drift', () => {
    expect(parseNaira('1,234.56')).toBe(1234.56);
    expect(parseNaira('NGN 99')).toBe(99);
    expect(parseNaira('12.345')).toBeNull();
    expect(parseNaira('-5')).toBeNull();
    const row = { ...emptyDraft(2), name: 'X', category: 'Y', unit: 'Z', price: '0.29' };
    expect(checkRow(row).value?.priceKobo).toBe(29);
  });

  it('caps a file at 500 items and says so', () => {
    const lines = ['name,category,price,unit'];
    for (let i = 0; i < 502; i++) lines.push(`Item ${i},Cat,100,Plate`);
    const parsed = parseMenuCsv(lines.join('\n'));
    expect(parsed.rows.length).toBe(500);
    expect(parsed.problems[0]).toContain('502 items');
  });

  it('accepts an optional image link and rejects anything that is not http(s)', () => {
    const parsed = parseMenuCsv(
      'name,category,price,unit,photo\nA,B,1,C,https://cdn.example.com/a.jpg\nD,E,2,F,a.jpg\n',
    );
    expect(checkRow(parsed.rows[0]).value?.imageUrl).toBe('https://cdn.example.com/a.jpg');
    expect(checkRow(parsed.rows[1]).errors).toEqual([
      'Image link "a.jpg" must start with http:// or https://.',
    ]);
  });

  it('matches photo file names to dish names, ignoring case, separators and copy markers', () => {
    expect(photoKey('Jollof-Rice (1).JPG')).toBe('jollof rice');
    expect(photoKey('jollof_rice copy.jpeg')).toBe('jollof rice');
    expect(photoKey('  Jollof   Rice ')).toBe('jollof rice');

    const rows = [
      { id: 1, name: 'Jollof Rice' },
      { id: 2, name: 'Heineken' },
      { id: 3, name: 'Heineken' },
    ];
    const result = matchPhotos(
      ['heineken.png', 'JOLLOF-RICE.jpg', 'Heineken (2).png', 'IMG_2041.jpg'],
      rows,
    );
    expect([...result.matched.entries()]).toEqual([
      [2, 0],
      [1, 1],
      [3, 2],
    ]);
    expect(result.unmatched).toEqual([3]);
  });
});
