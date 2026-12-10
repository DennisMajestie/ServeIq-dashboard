/**
 * CSV parsing and row validation for bulk-adding menu items.
 *
 * Prices in the file are in naira (what owners type); they are converted to integer kobo
 * only when the create request is built.
 */

export type PrepType = 'instant' | 'cook';

/** One editable row on the bulk add screen. All fields are kept as typed text. */
export interface BulkRowDraft {
  readonly line: number;
  name: string;
  category: string;
  price: string;
  unit: string;
  prepType: string;
  costPrice: string;
  trackStock: string;
  quantityInStock: string;
  reorderLevel: string;
  barcode: string;
  imageUrl: string;
}

export type BulkField = Exclude<keyof BulkRowDraft, 'line'>;

/** A row that passed validation, ready to become a create request. */
export interface ValidBulkRow {
  name: string;
  category: string;
  priceKobo: number;
  unit: string;
  prepType: PrepType;
  costPriceKobo?: number;
  trackStock?: boolean;
  quantityInStock?: number;
  reorderLevel?: number;
  barcode?: string;
  imageUrl?: string;
}

export interface RowCheck {
  readonly errors: readonly string[];
  readonly value: ValidBulkRow | null;
}

export interface ParsedFile {
  readonly rows: BulkRowDraft[];
  /** File-level problems (missing columns, empty file, too many rows). */
  readonly problems: readonly string[];
}

export const MAX_ROWS = 500;

/** Template columns in order. Required ones are marked in the header row of the template. */
export const COLUMNS: readonly { field: BulkField; header: string; required: boolean }[] = [
  { field: 'name', header: 'name', required: true },
  { field: 'category', header: 'category', required: true },
  { field: 'price', header: 'price', required: true },
  { field: 'unit', header: 'unit', required: true },
  { field: 'prepType', header: 'prep_type', required: false },
  { field: 'costPrice', header: 'cost_price', required: false },
  { field: 'trackStock', header: 'track_stock', required: false },
  { field: 'quantityInStock', header: 'quantity_in_stock', required: false },
  { field: 'reorderLevel', header: 'reorder_level', required: false },
  { field: 'barcode', header: 'barcode', required: false },
  { field: 'imageUrl', header: 'image_url', required: false },
];

/** Accepted header spellings, normalised (lower case, non-letters removed). */
const HEADER_ALIASES: Record<string, BulkField> = {
  name: 'name',
  itemname: 'name',
  item: 'name',
  category: 'category',
  price: 'price',
  sellingprice: 'price',
  pricenaira: 'price',
  unit: 'unit',
  preptype: 'prepType',
  prep: 'prepType',
  preparation: 'prepType',
  costprice: 'costPrice',
  cost: 'costPrice',
  costpricenaira: 'costPrice',
  trackstock: 'trackStock',
  quantityinstock: 'quantityInStock',
  quantity: 'quantityInStock',
  stock: 'quantityInStock',
  reorderlevel: 'reorderLevel',
  barcode: 'barcode',
  imageurl: 'imageUrl',
  image: 'imageUrl',
  imagelink: 'imageUrl',
  photo: 'imageUrl',
  photourl: 'imageUrl',
};

const TEMPLATE_EXAMPLES: readonly string[][] = [
  ['Jollof Rice', 'Main Course', '3500', 'Plate', 'cook', '1800', '', '', '', '', ''],
  [
    'Heineken',
    'Drinks',
    '1500',
    'Bottle',
    'instant',
    '900',
    'yes',
    '48',
    '12',
    '8712000025649',
    '',
  ],
];

/** The downloadable template: header row plus two example rows. */
export function templateCsv(): string {
  const lines = [COLUMNS.map((c) => c.header), ...TEMPLATE_EXAMPLES];
  return lines.map((cells) => cells.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}

/** Splits CSV text into rows of cells (RFC 4180: quotes, escaped quotes, CRLF, BOM). */
export function splitCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Parses a CSV file's text into editable draft rows. */
export function parseMenuCsv(text: string): ParsedFile {
  const table = splitCsv(text);
  if (table.length === 0) return { rows: [], problems: ['The file is empty.'] };

  const header = table[0].map(normaliseHeader);
  const fieldAt = header.map((h) => HEADER_ALIASES[h]);
  const missing = COLUMNS.filter((c) => c.required && !fieldAt.includes(c.field)).map(
    (c) => c.header,
  );
  if (missing.length) {
    return {
      rows: [],
      problems: [
        `Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. ` +
          'Download the template to see the expected columns.',
      ],
    };
  }

  const body = table.slice(1);
  const problems: string[] = [];
  if (body.length === 0) problems.push('The file has a header row but no items.');
  if (body.length > MAX_ROWS) {
    problems.push(
      `The file has ${body.length} items. Only the first ${MAX_ROWS} are shown; ` +
        'split the rest into another file.',
    );
  }

  const rows = body.slice(0, MAX_ROWS).map((cells, index) => {
    const draft = emptyDraft(index + 2);
    fieldAt.forEach((field, col) => {
      if (field) draft[field] = (cells[col] ?? '').trim();
    });
    return draft;
  });
  return { rows, problems };
}

export function emptyDraft(line: number): BulkRowDraft {
  return {
    line,
    name: '',
    category: '',
    price: '',
    unit: '',
    prepType: '',
    costPrice: '',
    trackStock: '',
    quantityInStock: '',
    reorderLevel: '',
    barcode: '',
    imageUrl: '',
  };
}

/** Validates one row. Errors are written for the person fixing the file. */
export function checkRow(row: BulkRowDraft): RowCheck {
  const errors: string[] = [];
  const name = row.name.trim();
  const category = row.category.trim();
  const unit = row.unit.trim();
  if (!name) errors.push('Name is required.');
  if (!category) errors.push('Category is required.');
  if (!unit) errors.push('Unit is required.');

  const price = parseNaira(row.price);
  if (row.price.trim() === '') errors.push('Price is required.');
  else if (price === null) errors.push(`Price "${row.price}" is not a number.`);

  const cost = row.costPrice.trim() === '' ? undefined : parseNaira(row.costPrice);
  if (cost === null) errors.push(`Cost price "${row.costPrice}" is not a number.`);

  const prep = parsePrep(row.prepType);
  if (prep === null) errors.push(`Prep type "${row.prepType}" must be "cook" or "instant".`);

  const quantity = parseCount(row.quantityInStock, 'Stock quantity', errors);
  const reorder = parseCount(row.reorderLevel, 'Reorder level', errors);

  const imageUrl = row.imageUrl.trim();
  if (imageUrl && !/^https?:\/\/\S+$/i.test(imageUrl)) {
    errors.push(`Image link "${imageUrl}" must start with http:// or https://.`);
  }

  let track = parseYesNo(row.trackStock);
  if (track === null) errors.push(`Track stock "${row.trackStock}" must be yes or no.`);
  // Giving a stock figure implies the item is tracked, unless the row says otherwise.
  if (track === undefined && (quantity !== undefined || reorder !== undefined)) track = true;

  if (errors.length || price === null || prep === null || cost === null || track === null) {
    return { errors, value: null };
  }

  const value: ValidBulkRow = {
    name,
    category,
    priceKobo: Math.round(price * 100),
    unit,
    prepType: prep,
  };
  if (cost !== undefined) value.costPriceKobo = Math.round(cost * 100);
  if (track !== undefined) value.trackStock = track;
  if (quantity !== undefined) value.quantityInStock = quantity;
  if (reorder !== undefined) value.reorderLevel = reorder;
  if (row.barcode.trim()) value.barcode = row.barcode.trim();
  if (imageUrl) value.imageUrl = imageUrl;
  return { errors: [], value };
}

/** Naira amount as typed by a person: allows ₦, NGN, spaces and thousands separators. */
export function parseNaira(text: string): number | null {
  const cleaned = text.replace(/₦|ngn|\s|,/gi, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

function parsePrep(text: string): PrepType | null {
  const value = text.trim().toLowerCase();
  if (value === '') return 'cook';
  if (value === 'cook' || value === 'kitchen') return 'cook';
  if (value === 'instant' || value === 'ready') return 'instant';
  return null;
}

function parseYesNo(text: string): boolean | undefined | null {
  const value = text.trim().toLowerCase();
  if (value === '') return undefined;
  if (['yes', 'y', 'true', '1'].includes(value)) return true;
  if (['no', 'n', 'false', '0'].includes(value)) return false;
  return null;
}

function parseCount(text: string, label: string, errors: string[]): number | undefined {
  const value = text.trim().replace(/,/g, '');
  if (value === '') return undefined;
  if (!/^\d+$/.test(value)) {
    errors.push(`${label} "${text}" must be a whole number.`);
    return undefined;
  }
  return Number(value);
}

function normaliseHeader(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Normalises a dish name or a photo file name so they can be matched:
 * "Jollof-Rice (1).JPG" and "jollof rice" both become "jollof rice".
 */
export function photoKey(text: string): string {
  return text
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .toLowerCase()
    .replace(/\(\d+\)|\bcopy\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Matches photo file names to rows by dish name. Each photo goes to the first row with the
 * same name that does not already have a photo from this batch.
 * Returns row id → photo index, plus the indexes of photos that matched nothing.
 */
export function matchPhotos(
  fileNames: readonly string[],
  rows: readonly { id: number; name: string }[],
): { matched: Map<number, number>; unmatched: number[] } {
  const matched = new Map<number, number>();
  const unmatched: number[] = [];
  fileNames.forEach((fileName, index) => {
    const key = photoKey(fileName);
    const row = key ? rows.find((r) => !matched.has(r.id) && photoKey(r.name) === key) : undefined;
    if (row) matched.set(row.id, index);
    else unmatched.push(index);
  });
  return { matched, unmatched };
}
