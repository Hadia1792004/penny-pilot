import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  SectionList,
  StyleSheet,
  View,
  type SectionListData,
  type SectionListRenderItem,
} from 'react-native';

import { SectionHeader, TransactionRow } from '@/components/common';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  FloatingAddButton,
  IconButton,
  Screen,
  Skeleton,
  TextField,
} from '@/components/ui';
import type { TransactionListItem } from '@/db/repositories/transactionRepository';
import { toCategoryVisual } from '@/features/categories/categoryVisual';
import { FilterSheet } from '@/features/transactions/components/FilterSheet';
import {
  SEARCH_DELAY_MS,
  useDebouncedValue,
  useHistory,
  useHistoryCategories,
} from '@/features/transactions/hooks/useHistory';
import {
  activeFilterChips,
  DEFAULT_HISTORY_FILTERS,
  filtersForCategoryPeriod,
  groupHistory,
  type CategoryPeriodParams,
  type HistoryFilters,
  type HistorySection,
} from '@/features/transactions/services/query';
import { formatDateLabel, todayKey, type DateKey } from '@/lib/dates';
import { formatMinor, formatSignedMinor } from '@/lib/money';
import { radius, size, spacing, tabularNums, useTheme } from '@/theme';

/** Shown when the history cannot be read (D-66). */
const HISTORY_LOAD_FAILED_MESSAGE = "Couldn't load your transactions.";

const SKELETON_ROWS = 4;

/**
 * Virtualisation for 1,000+ rows (P4-PERF-2): each batch builds more rows (default 10) and more
 * screens are kept ready around the visible one (default 21), so fast flings in the date view,
 * where each day header is also a list item, are less likely to show blank space.
 */
const LIST_INITIAL_ROWS = 20;
const LIST_BATCH_ROWS = 20;
const LIST_WINDOW_SCREENS = 31;

type HistoryListSection = HistorySection<TransactionListItem>;

/**
 * Transaction history — UI_UX_AND_BRANDING.md §5.5, FR-HIS-01–09, on the real database: search
 * (after a short pause in typing), filter chips with Clear all, a summary line and a virtualised
 * list grouped by date with each day's net. Sorted by amount, the list has no date sections
 * (D-66). Tapping a row opens Edit Transaction.
 */
export default function TransactionsScreen() {
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText, SEARCH_DELAY_MS);
  // The sheet's filters; the search text is kept apart so typing does not reopen anything.
  const [filters, setFilters] = useState<HistoryFilters>(DEFAULT_HISTORY_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const query = useMemo(() => ({ ...filters, search }), [filters, search]);
  const { categoryId, start, end } = useLocalSearchParams<CategoryPeriodParams>();
  const navigation = useNavigation<{ setParams: (params: CategoryPeriodParams) => void }>();

  // A Reports category tap (TC-REP-08, D-89) replaces the filters and search with that category
  // and period, once per link (state adjusted while rendering, not in an effect). The parameters
  // are then cleared, so the same tap later is a new link and applies again.
  const link =
    categoryId === undefined && start === undefined && end === undefined
      ? null
      : JSON.stringify([categoryId, start, end]);
  const [appliedLink, setAppliedLink] = useState<string | null>(null);
  if (link !== appliedLink) {
    setAppliedLink(link);
    const next = link === null ? null : filtersForCategoryPeriod({ categoryId, start, end });
    if (next) {
      setFilters(next);
      setSearchText('');
    }
  }
  useEffect(() => {
    // This tab's own parameters (the global `router.setParams` would change the root route).
    if (link !== null)
      navigation.setParams({ categoryId: undefined, start: undefined, end: undefined });
  }, [link, navigation]);

  const history = useHistory(query);
  const categories = useHistoryCategories();
  const today = todayKey();

  const categoryList = categories.status === 'ready' ? categories.data : [];
  const chips = activeFilterChips(
    filters,
    (id) => categoryList.find((category) => category.id === id)?.name,
  );
  const clearAll = () => {
    setFilters(DEFAULT_HISTORY_FILTERS);
    setSearchText('');
  };

  const data = history.status === 'ready' ? history.data : null;
  const sections = data ? groupHistory(data.items, data.dailyNet, query.sort) : [];
  const byAmount = query.sort === 'highest' || query.sort === 'lowest';

  // Stable render functions, so the list does not rebuild every row and header on each render.
  const renderItem = useCallback<SectionListRenderItem<TransactionListItem, HistoryListSection>>(
    ({ item, index, section }) => (
      <HistoryRow
        item={item}
        subtitle={rowSubtitle(item, byAmount, today)}
        first={index === 0}
        last={index === section.data.length - 1}
      />
    ),
    [byAmount, today],
  );
  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionListData<TransactionListItem, HistoryListSection> }) =>
      section.date === null ? null : (
        <DayHeader date={section.date} netMinor={section.netMinor} today={today} />
      ),
    [today],
  );

  return (
    <Screen
      title="Transactions"
      scrollable={false}
      overlay={<FloatingAddButton />}
      headerAction={
        <IconButton
          icon="options-outline"
          accessibilityLabel="Filter and sort"
          badge={chips.length}
          onPress={() => setSheetOpen(true)}
        />
      }
    >
      {history.status === 'error' ? (
        <ErrorBanner message={HISTORY_LOAD_FAILED_MESSAGE} onRetry={history.retry} />
      ) : null}
      {history.status === 'loading' ? (
        <View accessible accessibilityLabel="Loading" style={styles.placeholders}>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <Skeleton key={index} height={size.listRowMinHeight} />
          ))}
        </View>
      ) : null}

      {data && !data.anyTransactions ? (
        <EmptyState
          icon="list-outline"
          title="No transactions yet"
          message="Your income and expenses will be listed here, grouped by date."
          action={{ label: 'Add transaction', onPress: () => router.push('/transaction/new') }}
        />
      ) : null}

      {data && data.anyTransactions ? (
        <>
          <TextField
            variant="search"
            label="Search transactions"
            value={searchText}
            onChangeText={setSearchText}
            returnKeyType="search"
          />
          {chips.length > 0 ? (
            <View style={styles.chips}>
              {chips.map((chip) => (
                <Chip key={chip.key} label={chip.label} onRemove={() => setFilters(chip.without)} />
              ))}
              <Button label="Clear all" variant="ghost" onPress={clearAll} />
            </View>
          ) : null}
          <AppText variant="caption" color="textSecondary" style={tabularNums}>
            {summaryLine(data.summary)}
          </AppText>
          <SectionList
            style={styles.list}
            contentContainerStyle={styles.listContent}
            sections={sections}
            keyExtractor={(item) => String(item.id)}
            stickySectionHeadersEnabled={false}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={LIST_INITIAL_ROWS}
            maxToRenderPerBatch={LIST_BATCH_ROWS}
            windowSize={LIST_WINDOW_SCREENS}
            renderSectionHeader={renderSectionHeader}
            renderItem={renderItem}
            ListEmptyComponent={
              <EmptyState
                icon="search-outline"
                title="No transactions match your search or filters"
                message="Try a different search, or clear the filters."
                action={{ label: 'Clear filters', onPress: clearAll }}
              />
            }
          />
        </>
      ) : null}

      {sheetOpen ? (
        <FilterSheet
          initial={filters}
          categories={categoryList}
          onClose={() => setSheetOpen(false)}
          onApply={(next) => {
            setFilters(next);
            setSheetOpen(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

/** "12 transactions · Income Rs 50,000 · Expenses Rs 1,950" (§5.5; singular for one, D-66). */
function summaryLine(summary: { count: number; incomeMinor: number; expenseMinor: number }) {
  const noun = summary.count === 1 ? 'transaction' : 'transactions';
  return `${summary.count} ${noun} · Income ${formatMinor(summary.incomeMinor)} · Expenses ${formatMinor(summary.expenseMinor)}`;
}

/**
 * The note, or the date when there is none. In the amount-sorted list, which has no date
 * headers, the date always comes first: "Tue, 3 Nov · Lunch" (D-66).
 */
function rowSubtitle(item: TransactionListItem, byAmount: boolean, today: string): string {
  const date = formatDateLabel(item.date, today);
  if (byAmount) return item.note ? `${date} · ${item.note}` : date;
  return item.note ?? date;
}

/** A day's heading with its net (§5.5); memoised like the rows, as each day is a list item. */
const DayHeader = memo(function DayHeader({
  date,
  netMinor,
  today,
}: {
  date: DateKey;
  netMinor: number | null;
  today: string;
}) {
  return (
    <View style={styles.sectionHeader}>
      <SectionHeader
        title={formatDateLabel(date, today)}
        trailing={netMinor === null ? undefined : formatSignedMinor(netMinor)}
      />
    </View>
  );
});

/** One history row on a card-like background; memoised so long lists scroll smoothly (§9). */
const HistoryRow = memo(function HistoryRow({
  item,
  subtitle,
  first,
  last,
}: {
  item: TransactionListItem;
  subtitle: string;
  first: boolean;
  last: boolean;
}) {
  const { colors } = useTheme();
  const visual = toCategoryVisual({ icon: item.categoryIcon, color: item.categoryColor });
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.surface },
        first ? styles.rowFirst : null,
        last ? styles.rowLast : null,
      ]}
    >
      <TransactionRow
        type={item.type}
        amountMinor={item.amountMinor}
        categoryName={item.categoryName}
        categoryIcon={visual.icon}
        categoryColor={visual.color}
        subtitle={subtitle}
        onPress={() => router.push(`/transaction/${item.id}`)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  placeholders: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  list: { flex: 1 },
  // Leaves room for the floating Add button above the tab bar.
  listContent: { paddingBottom: spacing.xxxl + spacing.xxl },
  sectionHeader: { paddingTop: spacing.md, paddingBottom: spacing.sm },
  row: { paddingHorizontal: spacing.md },
  rowFirst: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  rowLast: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
});
