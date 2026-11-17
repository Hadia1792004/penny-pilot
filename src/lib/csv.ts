/**
 * CSV text for the transaction export (FR-SET-05, D-94): RFC 4180 records separated by CRLF,
 * preceded by a UTF-8 byte order mark so spreadsheet apps detect the encoding.
 */

/** U+FEFF, written as the bytes EF BB BF in UTF-8. */
export const CSV_BOM = String.fromCharCode(0xfeff);

/** RFC 4180 line break. */
const CRLF = '\r\n';

/** Characters a spreadsheet treats as the start of a formula (DATABASE_DESIGN.md §10). */
const FORMULA_START = ['=', '+', '-', '@'];

/** Characters that require a field to be quoted (RFC 4180 §2.6). */
const NEEDS_QUOTES = /[",\r\n]/;

/**
 * One field: a value starting with `=`, `+`, `-` or `@` gets a leading `'`, so a spreadsheet
 * shows it as text instead of running it as a formula (§10, TC-SET-09); then the field is quoted
 * if it contains a quote, comma or line break, with quotes doubled (RFC 4180).
 */
export function csvField(value: string): string {
  const safe = FORMULA_START.some((start) => value.startsWith(start)) ? `'${value}` : value;
  return NEEDS_QUOTES.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** One record: the fields joined by commas. */
export function csvRecord(values: readonly string[]): string {
  return values.map(csvField).join(',');
}

/** The whole file: BOM, then every record (the header first) each ended by CRLF. */
export function toCsv(records: readonly (readonly string[])[]): string {
  return CSV_BOM + records.map((record) => csvRecord(record) + CRLF).join('');
}
