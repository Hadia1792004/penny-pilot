import { zodResolver } from '@hookform/resolvers/zod';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, Stack, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CategoryTile, SectionHeader } from '@/components/common';
import {
  AmountInput,
  AppText,
  Button,
  Dialog,
  ErrorBanner,
  Icon,
  IconButton,
  Screen,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { EARLIEST_TRANSACTION_DATE, NOTE_MAX_LENGTH } from '@/constants/limits';
import { logError, userMessage } from '@/db/errors';
import { deletesOnPhoneOnly, HELD_RECORD_MESSAGES } from '@/features/sync/heldRecordText';
import type { HeldStatus } from '@/features/sync/services/heldRecords';
import { formatDateLabel, parseDateKey, toDateKey, todayKey } from '@/lib/dates';
import { categoryGridColumns } from '@/lib/fontScale';
import { formatAmountInputText, type TransactionType } from '@/lib/money';
import { useToast } from '@/providers/ToastProvider';
import { iconSize, opacity, radius, size, spacing, useTheme } from '@/theme';
import {
  transactionFormSchema,
  type TransactionFormValues,
  type TransactionInput,
} from '@/validation/transaction';

import { useCategoryOptions, type CategoryOption } from '../hooks/useTransactionData';

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;

/** Shown when a save fails (UI_UX_AND_BRANDING.md §5.4); the entered values are kept. */
export const SAVE_FAILED_MESSAGE = "Couldn't save. Your entry is still here — try again.";

/** Toast when deleting fails for an unexpected reason (D-59). */
export const DELETE_FAILED_MESSAGE = "Couldn't delete the transaction. Try again.";

/** Defaults for a new transaction: expense, today (FR-TXN-02). */
export function newTransactionValues(today: string = todayKey()): TransactionFormValues {
  return { type: 'expense', amountText: '', categoryId: null, date: today, note: '' };
}

type TransactionFormProps = {
  initial: TransactionFormValues;
  /** When editing: the transaction's own category, selectable even if archived (FR-TXN-07). */
  keptCategoryId?: number | null;
  /** Saves the validated input; throws if saving fails. */
  onSave: (input: TransactionInput) => Promise<void>;
  /** Edit mode: deletes the transaction after confirmation (FR-TXN-08). */
  onDelete?: () => Promise<void>;
  /** Edit mode: whether its changes stay on this phone (D-122). */
  held?: HeldStatus;
};

/**
 * Splits the category list into rows of `columns` (fewer at large font sizes, D-124), padding the
 * last row so tiles keep their width.
 */
function gridRows(categories: CategoryOption[], columns: number): (CategoryOption | null)[][] {
  const rows: (CategoryOption | null)[][] = [];
  for (let start = 0; start < categories.length; start += columns) {
    const row: (CategoryOption | null)[] = categories.slice(start, start + columns);
    while (row.length < columns) row.push(null);
    rows.push(row);
  }
  return rows;
}

/**
 * Add / Edit Transaction form (UI_UX_AND_BRANDING.md §5.4, FR-TXN-01–11). React Hook Form with
 * the Zod form schema; Save validates every field, shows a spinner and cannot be pressed twice.
 * Closing with unsaved changes (Close or Android Back) asks "Discard changes?" (TC-TXN-11).
 */
export function TransactionForm({
  initial,
  keptCategoryId = null,
  onSave,
  onDelete,
  held,
}: TransactionFormProps) {
  const { colors } = useTheme();
  const gridColumns = categoryGridColumns(useWindowDimensions().fontScale);
  const phoneOnly = held !== undefined && deletesOnPhoneOnly(held);
  const { showToast } = useToast();
  const navigation = useNavigation();
  const today = todayKey();
  const resolver = useMemo(() => zodResolver(transactionFormSchema(today)), [today]);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<TransactionFormValues, unknown, TransactionInput>({
    defaultValues: initial,
    resolver,
  });
  const type = useWatch({ control, name: 'type' });
  const categoryId = useWatch({ control, name: 'categoryId' });
  const categories = useCategoryOptions(type, keptCategoryId);

  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [pendingLeave, setPendingLeave] = useState<{ dispatch: () => void } | null>(null);
  const [discarding, setDiscarding] = useState<{ dispatch: () => void } | null>(null);
  const busy = isSubmitting || deleting;
  // Set synchronously on the first Save press, so a second press in the same moment is ignored.
  const savingRef = useRef(false);

  // Ask before leaving with unsaved changes; never after a successful save or delete.
  usePreventRemove(isDirty && done === null && discarding === null, ({ data }) => {
    // While saving or deleting, stay without asking; the form closes when that finishes.
    if (busy) return;
    setPendingLeave({ dispatch: () => navigation.dispatch(data.action) });
  });

  // Discard: the guard is off after this render, so the original leave action now goes through.
  useEffect(() => {
    discarding?.dispatch();
  }, [discarding]);

  // After a save or delete the guard is off; show the toast and close (FR-TXN-11).
  useEffect(() => {
    if (done === null) return;
    showToast(done);
    router.back();
  }, [done, showToast]);

  const changeType = (next: TransactionType) => {
    if (next === type) return;
    setValue('type', next, { shouldDirty: true });
    // Switching type clears the category, with a brief hint (§5.4, TC-TXN-04).
    if (categoryId !== null) {
      setValue('categoryId', null, { shouldDirty: true });
      showToast(`Choose ${next === 'income' ? 'an income' : 'an expense'} category`);
    }
  };

  const save = () => {
    if (savingRef.current) return;
    savingRef.current = true;
    let saved = false;
    void handleSubmit(async (input) => {
      setSaveError(null);
      try {
        await onSave(input);
        saved = true;
        setDone('Transaction saved');
      } catch (error) {
        logError('The transaction could not be saved.', error);
        // A known cause (e.g. the category was archived meanwhile) gets its own message (§11).
        setSaveError(userMessage(error, SAVE_FAILED_MESSAGE));
      }
    })().finally(() => {
      // Invalid input or a failed save: allow the next press. After a save the form closes.
      if (!saved) savingRef.current = false;
    });
  };

  const confirmDelete = async () => {
    if (!onDelete) return;
    setConfirmingDelete(false);
    setDeleting(true);
    try {
      await onDelete();
      setDone(phoneOnly ? HELD_RECORD_MESSAGES.deletedToast : 'Transaction deleted');
    } catch (error) {
      logError('The transaction could not be deleted.', error);
      setDeleting(false);
      showToast(userMessage(error, DELETE_FAILED_MESSAGE));
    }
  };

  const openDatePicker = (current: string, onChange: (date: string) => void) => {
    DateTimePickerAndroid.open({
      value: parseDateKey(current) ?? new Date(),
      mode: 'date',
      minimumDate: parseDateKey(EARLIEST_TRANSACTION_DATE) ?? undefined,
      // The picker cannot select future dates (§5.4, FR-TXN-05).
      maximumDate: new Date(),
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(toDateKey(date));
      },
    });
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <IconButton icon="close" accessibilityLabel="Close" onPress={() => router.back()} />
          ),
          headerRight: onDelete
            ? () => (
                <IconButton
                  icon="trash-outline"
                  accessibilityLabel="Delete transaction"
                  color="error"
                  onPress={() => setConfirmingDelete(true)}
                />
              )
            : undefined,
        }}
      />
      <Screen
        footer={<Button label="Save" onPress={save} loading={isSubmitting} disabled={busy} />}
      >
        {saveError ? <ErrorBanner message={saveError} /> : null}
        {held?.keptOnPhone ? (
          <AppText variant="caption" color="textSecondary">
            {HELD_RECORD_MESSAGES.caption}
          </AppText>
        ) : null}
        <SegmentedControl
          options={TYPE_OPTIONS}
          value={type}
          onChange={changeType}
          accessibilityLabel="Transaction type"
        />
        <Controller
          control={control}
          name="amountText"
          render={({ field }) => (
            <AmountInput
              value={field.value}
              onChangeText={(text) => field.onChange(formatAmountInputText(text))}
              type={type}
              error={errors.amountText?.message}
            />
          )}
        />

        <View style={styles.categoryHeader}>
          <View style={styles.grow}>
            <SectionHeader title="Category" />
          </View>
          <Button label="Manage" variant="ghost" onPress={() => router.push('/categories')} />
        </View>
        {categories.status === 'loading' ? (
          <AppText color="textSecondary">Loading categories…</AppText>
        ) : null}
        {categories.status === 'error' ? (
          <ErrorBanner message="Couldn't load the categories." onRetry={categories.retry} />
        ) : null}
        {categories.status === 'ready' && categories.data.length === 0 ? (
          <AppText color="textSecondary">
            {`No active ${type === 'income' ? 'income' : 'expense'} categories`}
          </AppText>
        ) : null}
        {categories.status === 'ready' && categories.data.length > 0 ? (
          <View style={styles.grid}>
            {gridRows(categories.data, gridColumns).map((row) => (
              <View key={row.map((category) => category?.id).join('|')} style={styles.gridRow}>
                {row.map((category, index) =>
                  category ? (
                    <CategoryTile
                      key={category.id}
                      name={category.name}
                      icon={category.icon}
                      color={category.color}
                      selected={category.id === categoryId}
                      onPress={() => setValue('categoryId', category.id, { shouldDirty: true })}
                    />
                  ) : (
                    <View key={`empty-${index}`} style={styles.grow} />
                  ),
                )}
              </View>
            ))}
          </View>
        ) : null}
        {errors.categoryId?.message ? (
          <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
            {errors.categoryId.message}
          </AppText>
        ) : null}

        <Controller
          control={control}
          name="date"
          render={({ field }) => (
            <View style={styles.field}>
              <AppText variant="label" color="textSecondary">
                Date
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Date, ${formatDateLabel(field.value, today)}`}
                accessibilityHint="Opens the date picker"
                onPress={() => openDatePicker(field.value, field.onChange)}
                style={({ pressed }) => [
                  styles.date,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: errors.date ? colors.error : colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Icon name="calendar-outline" size={iconSize.tile} color={colors.textSecondary} />
                <AppText>{formatDateLabel(field.value, today)}</AppText>
              </Pressable>
              {errors.date?.message ? (
                <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
                  {errors.date.message}
                </AppText>
              ) : null}
            </View>
          )}
        />

        <Controller
          control={control}
          name="note"
          render={({ field }) => (
            <TextField
              label="Note"
              value={field.value}
              onChangeText={field.onChange}
              placeholder="Optional"
              maxLength={NOTE_MAX_LENGTH}
              showCounter
              multiline
              error={errors.note?.message}
            />
          )}
        />
      </Screen>

      <Dialog
        visible={pendingLeave !== null}
        title="Discard changes?"
        message="Your changes to this transaction will be lost."
        onDismiss={() => setPendingLeave(null)}
        actions={[
          { label: 'Keep editing', onPress: () => setPendingLeave(null) },
          {
            label: 'Discard',
            variant: 'destructive',
            onPress: () => {
              setDiscarding(pendingLeave);
              setPendingLeave(null);
            },
          },
        ]}
      />
      <Dialog
        visible={confirmingDelete}
        title="Delete this transaction?"
        message={phoneOnly ? HELD_RECORD_MESSAGES.deleteMessage : "This can't be undone."}
        onDismiss={() => setConfirmingDelete(false)}
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingDelete(false) },
          { label: 'Delete', variant: 'destructive', onPress: () => void confirmDelete() },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  categoryHeader: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  grid: { gap: spacing.sm },
  gridRow: { flexDirection: 'row', gap: spacing.sm },
  field: { gap: spacing.xs },
  pressed: { opacity: opacity.pressed },
  date: {
    minHeight: size.inputHeight,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
});
