import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SampleDataNote, SectionHeader } from '@/components/common';
import { AppText, Button, Chip, Dialog, Sheet, TextField } from '@/components/ui';
import { formatAmountInputText } from '@/lib/money';
import { spacing } from '@/theme';

/** What the sheet edits: the overall budget, an existing category budget, or a new one. */
export type BudgetSheetTarget =
  | { kind: 'overall'; limitText: string; isNew: boolean }
  | { kind: 'category'; categoryName: string; limitText: string }
  | { kind: 'newCategory'; choices: string[] };

type SetBudgetSheetProps = {
  target: BudgetSheetTarget | null;
  /** "November 2026" — budgets apply from the current month (D-16). */
  monthLabel: string;
  onClose: () => void;
  /** Saving and removing budgets arrive in Phase 5. */
  onSave: () => void;
  onRemove: () => void;
};

/**
 * Set Budget sheet (UI_UX_AND_BRANDING.md §5.6): the category (fixed when editing, picked from
 * active expense categories without a budget when adding), the monthly limit, the "applies from"
 * helper, Save, and Remove budget with a confirmation when editing.
 */
export function SetBudgetSheet({
  target,
  monthLabel,
  onClose,
  onSave,
  onRemove,
}: SetBudgetSheetProps) {
  return (
    <Sheet
      visible={target !== null}
      title={target && !isEditing(target) ? 'Set budget' : 'Edit budget'}
      onClose={onClose}
    >
      {/* Keyed so each opening starts from the target's own values. */}
      {target ? (
        <BudgetForm
          key={JSON.stringify(target)}
          target={target}
          monthLabel={monthLabel}
          onSave={onSave}
          onRemove={onRemove}
        />
      ) : null}
    </Sheet>
  );
}

function isEditing(target: BudgetSheetTarget): boolean {
  return target.kind === 'category' || (target.kind === 'overall' && !target.isNew);
}

function BudgetForm({
  target,
  monthLabel,
  onSave,
  onRemove,
}: {
  target: BudgetSheetTarget;
  monthLabel: string;
  onSave: () => void;
  onRemove: () => void;
}) {
  const [limitText, setLimitText] = useState(target.kind === 'newCategory' ? '' : target.limitText);
  const [category, setCategory] = useState<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  return (
    <>
      <View style={styles.group}>
        <SectionHeader title="Category" />
        {target.kind === 'newCategory' ? (
          <View style={styles.chips}>
            {target.choices.map((name) => (
              <Chip
                key={name}
                label={name}
                selected={name === category}
                onPress={() => setCategory(name)}
              />
            ))}
          </View>
        ) : (
          <AppText>{target.kind === 'overall' ? 'Overall budget' : target.categoryName}</AppText>
        )}
      </View>

      <TextField
        label="Monthly limit (Rs)"
        value={limitText}
        onChangeText={(text) => setLimitText(formatAmountInputText(text))}
        keyboardType="decimal-pad"
        placeholder="0"
        helperText={`Applies from ${monthLabel} and repeats every month`}
      />

      <Button label="Save" onPress={onSave} />
      {isEditing(target) ? (
        <Button label="Remove budget" variant="ghost" onPress={() => setConfirmingRemove(true)} />
      ) : null}
      <SampleDataNote>Saving budgets arrives in Phase 5.</SampleDataNote>

      <Dialog
        visible={confirmingRemove}
        title="Remove this budget?"
        message="Earlier months keep their budget."
        onDismiss={() => setConfirmingRemove(false)}
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingRemove(false) },
          {
            label: 'Remove',
            variant: 'destructive',
            onPress: () => {
              setConfirmingRemove(false);
              onRemove();
            },
          },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
