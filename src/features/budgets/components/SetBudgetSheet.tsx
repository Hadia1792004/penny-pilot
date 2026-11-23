import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/common';
import { AppText, Button, Chip, Dialog, ErrorBanner, Sheet, TextField } from '@/components/ui';
import { logError, userMessage } from '@/db/errors';
import type { BudgetCategoryOption } from '@/features/budgets/services/budgetService';
import { deletesOnPhoneOnly, HELD_RECORD_MESSAGES } from '@/features/sync/heldRecordText';
import type { HeldStatus } from '@/features/sync/services/heldRecords';
import { formatAmountInputText, formatMinor } from '@/lib/money';
import { spacing } from '@/theme';
import {
  budgetFormSchema,
  type BudgetFormValues,
  type BudgetInput,
  type BudgetRemoveInput,
} from '@/validation/budget';

/** Shown when a save fails (UI_UX_AND_BRANDING.md §5.4, §5.6); the entered values are kept. */
export const BUDGET_SAVE_FAILED_MESSAGE = "Couldn't save. Your entry is still here — try again.";

/** Shown when removing fails for an unexpected reason (D-82). */
export const BUDGET_REMOVE_FAILED_MESSAGE = "Couldn't remove the budget. Try again.";

/** What the sheet edits: the overall budget, an existing category budget, or a new one. */
export type BudgetSheetTarget =
  /** `limitMinor` null: no overall budget yet. */
  | { kind: 'overall'; limitMinor: number | null }
  | { kind: 'category'; categoryId: number; categoryName: string; limitMinor: number }
  /** Active expense categories without a budget (FR-BUD-02, TC-BUD-03). */
  | { kind: 'newCategory'; choices: BudgetCategoryOption[] };

type SetBudgetSheetProps = {
  target: BudgetSheetTarget | null;
  /** "November 2026" — budgets apply from the current month (D-16). */
  monthLabel: string;
  onClose: () => void;
  /** Saves the validated input; throws if saving fails (the sheet then stays open). */
  onSave: (input: BudgetInput) => Promise<void>;
  /** Removes the edited budget after confirmation; throws if removing fails. */
  onRemove: (input: BudgetRemoveInput) => Promise<void>;
  /** Whether a change to the edited budget stays on this phone (D-122). */
  held?: HeldStatus;
};

/**
 * Set Budget sheet (UI_UX_AND_BRANDING.md §5.6, FR-BUD-01–04, 10): the category (fixed when
 * editing, picked from active expense categories without a budget when adding), the monthly
 * limit, the "applies from" helper, Save, and Remove budget with a confirmation when editing.
 */
export function SetBudgetSheet({
  target,
  monthLabel,
  onClose,
  onSave,
  onRemove,
  held,
}: SetBudgetSheetProps) {
  return (
    <Sheet
      visible={target !== null}
      title={target && isEditing(target) ? 'Edit budget' : 'Set budget'}
      onClose={onClose}
    >
      {/* Keyed so each opening starts from the target's own values. */}
      {target ? (
        <BudgetForm
          key={targetKey(target)}
          target={target}
          monthLabel={monthLabel}
          onSave={onSave}
          onRemove={onRemove}
          held={held}
        />
      ) : null}
    </Sheet>
  );
}

function isEditing(target: BudgetSheetTarget): boolean {
  return target.kind === 'category' || (target.kind === 'overall' && target.limitMinor !== null);
}

function targetKey(target: BudgetSheetTarget): string {
  if (target.kind === 'overall') return `overall:${target.limitMinor}`;
  if (target.kind === 'category') return `category:${target.categoryId}:${target.limitMinor}`;
  return `new:${target.choices.map((choice) => choice.id).join(',')}`;
}

function initialValues(target: BudgetSheetTarget): BudgetFormValues {
  switch (target.kind) {
    case 'overall':
      return {
        categoryId: null,
        amountText:
          target.limitMinor === null ? '' : formatMinor(target.limitMinor).replace('Rs ', ''),
      };
    case 'category':
      return {
        categoryId: target.categoryId,
        amountText: formatMinor(target.limitMinor).replace('Rs ', ''),
      };
    case 'newCategory':
      return { categoryId: null, amountText: '' };
  }
}

function BudgetForm({
  target,
  monthLabel,
  onSave,
  onRemove,
  held,
}: {
  target: BudgetSheetTarget;
  monthLabel: string;
  onSave: (input: BudgetInput) => Promise<void>;
  onRemove: (input: BudgetRemoveInput) => Promise<void>;
  held?: HeldStatus;
}) {
  const scope = target.kind === 'overall' ? 'overall' : 'category';
  const resolver = useMemo(() => zodResolver(budgetFormSchema(scope)), [scope]);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BudgetFormValues, unknown, BudgetInput>({
    defaultValues: initialValues(target),
    resolver,
  });
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const busy = isSubmitting || removing;
  // Set synchronously on the first Save press, so a second press in the same moment is ignored.
  const savingRef = useRef(false);

  const save = () => {
    if (savingRef.current) return;
    savingRef.current = true;
    void handleSubmit(async (input) => {
      setBanner(null);
      try {
        await onSave(input);
      } catch (error) {
        logError('The budget could not be saved.', error);
        // A known cause (e.g. the category was archived meanwhile) gets its own message (§11).
        setBanner(userMessage(error, BUDGET_SAVE_FAILED_MESSAGE));
      }
    })().finally(() => {
      savingRef.current = false;
    });
  };

  const confirmRemove = async () => {
    setConfirmingRemove(false);
    setBanner(null);
    setRemoving(true);
    try {
      await onRemove({ categoryId: target.kind === 'category' ? target.categoryId : null });
    } catch (error) {
      logError('The budget could not be removed.', error);
      setBanner(userMessage(error, BUDGET_REMOVE_FAILED_MESSAGE));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      {banner ? <ErrorBanner message={banner} /> : null}
      {held?.keptOnPhone ? (
        <AppText variant="caption" color="textSecondary">
          {HELD_RECORD_MESSAGES.caption}
        </AppText>
      ) : null}

      <View style={styles.group}>
        <SectionHeader title="Category" />
        {target.kind === 'newCategory' ? (
          <Controller
            control={control}
            name="categoryId"
            render={({ field }) => (
              <View style={styles.chips}>
                {target.choices.map((choice) => (
                  <Chip
                    key={choice.id}
                    label={choice.name}
                    selected={choice.id === field.value}
                    onPress={() => field.onChange(choice.id)}
                  />
                ))}
              </View>
            )}
          />
        ) : (
          <AppText>{target.kind === 'overall' ? 'Overall budget' : target.categoryName}</AppText>
        )}
        {errors.categoryId?.message ? (
          <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
            {errors.categoryId.message}
          </AppText>
        ) : null}
      </View>

      <Controller
        control={control}
        name="amountText"
        render={({ field }) => (
          <TextField
            label="Monthly limit (Rs)"
            value={field.value}
            onChangeText={(text) => field.onChange(formatAmountInputText(text))}
            keyboardType="decimal-pad"
            placeholder="0"
            helperText={`Applies from ${monthLabel} and repeats every month`}
            error={errors.amountText?.message}
          />
        )}
      />

      <Button label="Save" onPress={save} loading={isSubmitting} disabled={busy} />
      {isEditing(target) ? (
        <Button
          label="Remove budget"
          variant="ghost"
          onPress={() => setConfirmingRemove(true)}
          loading={removing}
          disabled={busy}
        />
      ) : null}

      <Dialog
        visible={confirmingRemove}
        title="Remove this budget?"
        message={
          held !== undefined && deletesOnPhoneOnly(held)
            ? HELD_RECORD_MESSAGES.deleteMessage
            : 'Earlier months keep their budget.'
        }
        onDismiss={() => setConfirmingRemove(false)}
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingRemove(false) },
          { label: 'Remove', variant: 'destructive', onPress: () => void confirmRemove() },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
