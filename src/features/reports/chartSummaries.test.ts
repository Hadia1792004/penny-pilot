import type { ReportCategory } from '@/features/reports/services/reportService';

import {
  dailyChartSummary,
  dayBarText,
  donutSummary,
  formatShareTenths,
  monthBarText,
  monthChartSummary,
  monthExpenseText,
  trendChartSummary,
} from './chartSummaries';

/** Chart text summaries (UI_UX_AND_BRANDING.md §5.7, TC-REP-09, D-87). */

const category = (name: string, amountMinor: number, shareTenths: number): ReportCategory => ({
  categoryId: 1,
  name,
  icon: 'fast-food-outline',
  color: 'cat.orange',
  archived: false,
  amountMinor,
  shareTenths,
});

describe('formatShareTenths (D-87)', () => {
  it.each([
    [500, '50'], // TC-REP-05
    [300, '30'],
    [333, '33.3'],
    [1000, '100'],
    [5, '0.5'],
    [0, '0'],
  ])('%p → %p', (tenths, text) => {
    expect(formatShareTenths(tenths)).toBe(text);
  });

  it.each([-1, 2.5, Number.NaN])('rejects %p', (tenths) => {
    expect(() => formatShareTenths(tenths)).toThrow(RangeError);
  });
});

describe('month chart', () => {
  const series = [
    { month: '2026-06', incomeMinor: 0, expenseMinor: 0 },
    { month: '2026-07', incomeMinor: 0, expenseMinor: 0 },
    { month: '2026-08', incomeMinor: 0, expenseMinor: 0 },
    { month: '2026-09', incomeMinor: 0, expenseMinor: 0 },
    { month: '2026-10', incomeMinor: 0, expenseMinor: 0 },
    { month: '2026-11', incomeMinor: 5000000, expenseMinor: 3245000 },
  ];

  it('describes one month like the §5.7 example', () => {
    expect(monthBarText({ month: '2026-11', incomeMinor: 5000000, expenseMinor: 3245000 })).toBe(
      'November: income Rs 50,000, expenses Rs 32,450',
    );
  });

  it('reads every month, oldest first', () => {
    expect(monthChartSummary(series)).toBe(
      'Income vs. expenses, June to November 2026. June: income Rs 0, expenses Rs 0; ' +
        'July: income Rs 0, expenses Rs 0; August: income Rs 0, expenses Rs 0; ' +
        'September: income Rs 0, expenses Rs 0; October: income Rs 0, expenses Rs 0; ' +
        'November: income Rs 50,000, expenses Rs 32,450.',
    );
  });

  it('names both years across a year end', () => {
    const summary = monthChartSummary([
      { month: '2025-12', incomeMinor: 0, expenseMinor: 0 },
      { month: '2026-01', incomeMinor: 0, expenseMinor: 12345 },
    ]);
    expect(summary).toBe(
      'Income vs. expenses, December 2025 to January 2026. December: income Rs 0, expenses Rs 0; ' +
        'January: income Rs 0, expenses Rs 123.45.',
    );
  });
});

describe('daily chart', () => {
  it('describes one day', () => {
    expect(dayBarText({ date: '2026-11-09', expenseMinor: 150000 })).toBe('Monday Rs 1,500');
  });

  it('reads the week label and all seven days', () => {
    const days = ['09', '10', '11', '12', '13', '14', '15'].map((day, index) => ({
      date: `2026-11-${day}`,
      expenseMinor: index === 0 ? 150000 : 0,
    }));
    expect(dailyChartSummary('2026-11-09', days)).toBe(
      'Daily expenses, 9–15 Nov 2026. Monday Rs 1,500; Tuesday Rs 0; Wednesday Rs 0; ' +
        'Thursday Rs 0; Friday Rs 0; Saturday Rs 0; Sunday Rs 0.',
    );
  });
});

describe('donutSummary', () => {
  it('reads the total and each category with its share (TC-REP-05)', () => {
    expect(
      donutSummary(1000000, [
        category('Food', 500000, 500),
        category('Transportation', 300000, 300),
        category('Bills', 200000, 200),
      ]),
    ).toBe(
      'Spending by category, total Rs 10,000. Food Rs 5,000, 50 percent; ' +
        'Transportation Rs 3,000, 30 percent; Bills Rs 2,000, 20 percent.',
    );
  });

  it('keeps one decimal when the share is not whole', () => {
    expect(donutSummary(3, [category('Food', 1, 333), category('Bills', 2, 667)])).toBe(
      'Spending by category, total Rs 0.03. Food Rs 0.01, 33.3 percent; ' +
        'Bills Rs 0.02, 66.7 percent.',
    );
  });
});

describe('spending trend (FR-REP-08, D-95)', () => {
  const series = [
    { month: '2026-06', incomeMinor: 0, expenseMinor: 0 },
    { month: '2026-07', incomeMinor: 0, expenseMinor: 1240000 },
    { month: '2026-08', incomeMinor: 0, expenseMinor: 0 },
    { month: '2026-09', incomeMinor: 0, expenseMinor: 3100050 },
    { month: '2026-10', incomeMinor: 0, expenseMinor: 120000 },
    { month: '2026-11', incomeMinor: 5000000, expenseMinor: 3245000 },
  ];

  it('describes one month by its expenses only', () => {
    expect(
      monthExpenseText({ month: '2026-11', incomeMinor: 5000000, expenseMinor: 3245000 }),
    ).toBe('November Rs 32,450');
  });

  it('reads every month, oldest first (N1)', () => {
    expect(trendChartSummary(series)).toBe(
      'Spending trend, June to November 2026. June Rs 0; July Rs 12,400; August Rs 0; ' +
        'September Rs 31,000.50; October Rs 1,200; November Rs 32,450.',
    );
  });

  it('names both years across a year end', () => {
    expect(
      trendChartSummary([
        { month: '2025-12', incomeMinor: 0, expenseMinor: 500000 },
        { month: '2026-01', incomeMinor: 0, expenseMinor: 0 },
      ]),
    ).toBe('Spending trend, December 2025 to January 2026. December Rs 5,000; January Rs 0.');
  });
});
