import { CSV_BOM, csvField, csvRecord, toCsv } from './csv';

/** CSV export text (FR-SET-05, DATABASE_DESIGN.md §10, RFC 4180, D-94). */

describe('csvField', () => {
  it('leaves ordinary text unchanged', () => {
    expect(csvField('Food & Groceries')).toBe('Food & Groceries');
    expect(csvField('1250.50')).toBe('1250.50');
    expect(csvField('')).toBe('');
    expect(csvField('چائے')).toBe('چائے');
  });

  // DATABASE_DESIGN.md §10: cells beginning with =, +, - or @ are prefixed with '.
  it.each([
    ['=1+1', "'=1+1"],
    ['+92 300 1234567', "'+92 300 1234567"],
    ['-5 discount', "'-5 discount"],
    ['@SUM(A1:A2)', "'@SUM(A1:A2)"],
  ])('prefixes %p with an apostrophe (TC-SET-09)', (value, field) => {
    expect(csvField(value)).toBe(field);
  });

  it('only checks the first character', () => {
    expect(csvField('a=b')).toBe('a=b');
    expect(csvField(' =1')).toBe(' =1');
  });

  it('leaves other leading characters alone: only the four documented ones are prefixed', () => {
    expect(csvField('\tcell')).toBe('\tcell');
    expect(csvField("'quoted")).toBe("'quoted");
  });

  it.each([
    ['Lunch, tea', '"Lunch, tea"'],
    ['The "big" shop', '"The ""big"" shop"'],
    ['two\nlines', '"two\nlines"'],
    ['two\r\nlines', '"two\r\nlines"'],
  ])('quotes %p as RFC 4180 requires', (value, field) => {
    expect(csvField(value)).toBe(field);
  });

  it('prefixes before quoting, so the apostrophe is inside the quotes', () => {
    expect(csvField('=HYPERLINK("http://x", "y")')).toBe('"\'=HYPERLINK(""http://x"", ""y"")"');
  });
});

describe('csvRecord', () => {
  it('joins the fields with commas', () => {
    expect(csvRecord(['2026-11-16', 'Expense', 'Food, drinks', '1250.00', '=1'])).toBe(
      '2026-11-16,Expense,"Food, drinks",1250.00,\'=1',
    );
  });

  it('keeps empty fields', () => {
    expect(csvRecord(['a', '', 'c'])).toBe('a,,c');
  });
});

describe('toCsv', () => {
  it('starts with the UTF-8 byte order mark and ends every record with CRLF', () => {
    expect(
      toCsv([
        ['Date', 'Note'],
        ['2026-11-16', 'Lunch'],
      ]),
    ).toBe(`${CSV_BOM}Date,Note\r\n2026-11-16,Lunch\r\n`);
  });

  it('is the single character U+FEFF (written as EF BB BF in UTF-8)', () => {
    expect(CSV_BOM).toHaveLength(1);
    expect(CSV_BOM.charCodeAt(0)).toBe(0xfeff);
  });

  it('is only the byte order mark without records', () => {
    expect(toCsv([])).toBe(CSV_BOM);
  });
});
