import { formatMonthYear } from './dates';

describe('formatMonthYear', () => {
  it('formats a date as "Month YYYY"', () => {
    expect(formatMonthYear(new Date(2026, 10, 9))).toBe('November 2026');
  });

  it('handles the first and last months of the year', () => {
    expect(formatMonthYear(new Date(2025, 0, 1))).toBe('January 2025');
    expect(formatMonthYear(new Date(2025, 11, 31))).toBe('December 2025');
  });
});
