import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SampleDataNote, SectionHeader, TransactionRow } from '@/components/common';
import {
  AppText,
  Card,
  EmptyState,
  FloatingAddButton,
  IconButton,
  Screen,
  TextField,
} from '@/components/ui';
import {
  SAMPLE_TRANSACTIONS,
  sampleCategory,
  sampleSections,
  sampleTotals,
} from '@/constants/sampleData';
import { FilterSheet } from '@/features/transactions/components/FilterSheet';
import { formatMinor, formatSignedMinor } from '@/lib/money';
import { useToast } from '@/providers/ToastProvider';
import { spacing, tabularNums } from '@/theme';

/** Transaction history — UI_UX_AND_BRANDING.md §5.5, with Phase 2 sample data (D-40). */
export default function TransactionsScreen() {
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sections = sampleSections(SAMPLE_TRANSACTIONS);
  const totals = sampleTotals(SAMPLE_TRANSACTIONS);

  return (
    <Screen
      title="Transactions"
      overlay={<FloatingAddButton />}
      headerAction={
        <IconButton
          icon="options-outline"
          accessibilityLabel="Filter and sort"
          onPress={() => setFiltersOpen(true)}
        />
      }
    >
      {sections.length === 0 ? (
        <EmptyState
          icon="list-outline"
          title="No transactions yet"
          message="Your income and expenses will be listed here, grouped by date."
          action={{ label: 'Add transaction', onPress: () => router.push('/transaction/new') }}
        />
      ) : (
        <>
          <TextField
            variant="search"
            label="Search transactions"
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          <AppText variant="caption" color="textSecondary" style={tabularNums}>
            {`${totals.count} transactions · Income ${formatMinor(totals.incomeMinor)} · Expenses ${formatMinor(totals.expenseMinor)}`}
          </AppText>
          {sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <SectionHeader title={section.title} trailing={formatSignedMinor(section.netMinor)} />
              <Card>
                {section.data.map((transaction) => {
                  const category = sampleCategory(transaction.categoryName);
                  return (
                    <TransactionRow
                      key={transaction.id}
                      type={transaction.type}
                      amountMinor={transaction.amountMinor}
                      categoryName={category.name}
                      categoryIcon={category.icon}
                      categoryColor={category.color}
                      subtitle={transaction.note ?? transaction.dateLabel}
                      // Sample rows are not real transactions, so they cannot open Edit (D-59).
                      onPress={() =>
                        showToast('Opening transactions from the history arrives in Phase 4.')
                      }
                    />
                  );
                })}
              </Card>
            </View>
          ))}
          <SampleDataNote>
            Sample data. Search, filters and sorting arrive in Phase 4.
          </SampleDataNote>
        </>
      )}
      <FilterSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        onApply={() => {
          setFiltersOpen(false);
          showToast('Filters arrive in Phase 4.');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
});
