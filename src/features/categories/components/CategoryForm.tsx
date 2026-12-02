import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryIcon, SectionHeader } from '@/components/common';
import {
  AppText,
  Button,
  Card,
  Dialog,
  ErrorBanner,
  Icon,
  Screen,
  SegmentedControl,
  TextField,
  type IconName,
} from '@/components/ui';
import { CATEGORY_ICONS, categoryIconLabel } from '@/constants/categories';
import { CATEGORY_NAME_MAX_LENGTH } from '@/constants/limits';
import { logError, userMessage } from '@/db/errors';
import type { Category, CategoryUsage } from '@/db/repositories/categoryRepository';
import { deletesOnPhoneOnly, HELD_RECORD_MESSAGES } from '@/features/sync/heldRecordText';
import type { HeldStatus } from '@/features/sync/services/heldRecords';
import { SAVE_FAILED_MESSAGE } from '@/features/transactions/components/TransactionForm';
import { useToast } from '@/providers/ToastProvider';
import {
  CATEGORY_COLOR_TOKENS,
  categoryColorLabel,
  iconSize,
  MIN_TOUCH_TARGET,
  opacity,
  radius,
  size,
  spacing,
  useTheme,
  type CategoryColorToken,
} from '@/theme';
import {
  CATEGORY_MESSAGES,
  categoryCreateSchema,
  categoryInUseMessage,
  duplicateCategoryMessage,
  type CategoryCreateInput,
} from '@/validation/category';

import { toCategoryVisual } from '../categoryVisual';
import { CategoryError } from '../services/categoryService';

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;

/** Shown when the categories cannot be read (D-64). */
export const CATEGORIES_LOAD_FAILED_MESSAGE = "Couldn't load your categories.";

/** Toast when deleting fails for an unexpected reason (D-64). */
export const CATEGORY_DELETE_FAILED_MESSAGE = "Couldn't delete the category. Try again.";

/** What the form holds; the same shape as a new category. */
export type CategoryFormValues = {
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
};

const NEW_CATEGORY: CategoryFormValues = {
  name: '',
  type: 'expense',
  icon: CATEGORY_ICONS[0] ?? 'ellipsis-horizontal-circle-outline',
  color: CATEGORY_COLOR_TOKENS[0],
};

type CategoryFormProps = {
  /**
   * The category being edited and how it is used; omit for Add Category. `hasActiveBudget`: a
   * budget is in effect this month, so archiving ends it (FR-CAT-07).
   */
  editing?: { category: Category; usage: CategoryUsage; hasActiveBudget?: boolean };
  /** Saves the validated values; throws to show an error. */
  onSave: (values: CategoryCreateInput) => Promise<void>;
  onArchive?: () => Promise<void>;
  onRestore?: () => Promise<void>;
  onDelete?: () => Promise<void>;
  /** Edit mode: whether its changes stay on this phone (D-122). */
  held?: HeldStatus;
};

/** Why Delete is not offered, or `null` when the category can be deleted (§5.10, D-53). */
function deleteBlockedReason(category: Category, usage: CategoryUsage): string | null {
  if (category.isDefault) return CATEGORY_MESSAGES.defaultNotDeletable;
  if (usage.transactionCount > 0) return categoryInUseMessage(usage.transactionCount);
  if (usage.hasBudgetHistory) return CATEGORY_MESSAGES.hasBudgetHistory;
  return null;
}

/**
 * Add / Edit Category form (UI_UX_AND_BRANDING.md §5.10, FR-CAT-02–06): name with a 0/30
 * counter, type (add mode only), icon grid (the 24 curated icons, D-60), 12 colour swatches and
 * a live preview. React Hook Form with the Zod schema; Save shows a spinner and cannot be
 * pressed twice. Archive and Delete ask for confirmation first (§3.5). After Save, Archive,
 * Restore or Delete the form shows a toast and returns to Manage Categories (D-64).
 */
export function CategoryForm({
  editing,
  onSave,
  onArchive,
  onRestore,
  onDelete,
  held,
}: CategoryFormProps) {
  const { showToast } = useToast();
  const phoneOnly = held !== undefined && deletesOnPhoneOnly(held);
  const category = editing?.category;
  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues, unknown, CategoryCreateInput>({
    defaultValues: category
      ? { name: category.name, type: category.type, icon: category.icon, color: category.color }
      : NEW_CATEGORY,
    resolver: zodResolver(categoryCreateSchema),
  });
  const [name, type, icon, color] = useWatch({ control, name: ['name', 'type', 'icon', 'color'] });
  const visual = toCategoryVisual({ icon, color });

  const [banner, setBanner] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const busy = isSubmitting || working || done !== null;
  // Set synchronously on the first Save press, so a second press in the same moment is ignored.
  const savingRef = useRef(false);

  useEffect(() => {
    if (done === null) return;
    showToast(done);
    router.back();
  }, [done, showToast]);

  const save = () => {
    if (savingRef.current) return;
    savingRef.current = true;
    let saved = false;
    void handleSubmit(async (input) => {
      setBanner(null);
      try {
        await onSave(input);
        saved = true;
        setDone(category ? 'Category saved' : 'Category added');
      } catch (error) {
        const duplicate = error instanceof CategoryError ? error.details.duplicate : undefined;
        if (duplicate) {
          setError('name', {
            message: duplicateCategoryMessage(duplicate.type, duplicate.name, duplicate.archived),
          });
          return;
        }
        logError('The category could not be saved.', error);
        setBanner(
          error instanceof CategoryError && error.code === 'CATEGORY_NOT_FOUND'
            ? CATEGORY_MESSAGES.notFound
            : userMessage(error, SAVE_FAILED_MESSAGE),
        );
      }
    })().finally(() => {
      // Invalid input or a failed save: allow the next press. After a save the form closes.
      if (!saved) savingRef.current = false;
    });
  };

  /**
   * Archive, Restore or Delete: on success the toast `doneMessage` and close; on failure a toast
   * with the known cause, or `failedMessage`.
   */
  const run = async (
    action: (() => Promise<void>) | undefined,
    doneMessage: string,
    failedMessage?: string,
  ) => {
    if (!action || busy) return;
    setWorking(true);
    try {
      await action();
      setDone(doneMessage);
    } catch (error) {
      logError('The category could not be changed.', error);
      setWorking(false);
      if (error instanceof CategoryError && error.code === 'CATEGORY_IN_USE') {
        showToast(categoryInUseMessage(error.details.transactionCount ?? 0));
      } else if (error instanceof CategoryError && error.code === 'CATEGORY_NOT_FOUND') {
        showToast(CATEGORY_MESSAGES.notFound);
      } else {
        showToast(userMessage(error, failedMessage));
      }
    }
  };

  const blocked = editing ? deleteBlockedReason(editing.category, editing.usage) : null;

  return (
    <>
      <Screen
        footer={<Button label="Save" onPress={save} loading={isSubmitting} disabled={busy} />}
      >
        {banner ? <ErrorBanner message={banner} /> : null}
        {held?.keptOnPhone ? (
          <AppText variant="caption" color="textSecondary">
            {HELD_RECORD_MESSAGES.caption}
          </AppText>
        ) : null}
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <TextField
              label="Name"
              value={field.value}
              onChangeText={field.onChange}
              maxLength={CATEGORY_NAME_MAX_LENGTH}
              showCounter
              autoCapitalize="words"
              error={errors.name?.message}
            />
          )}
        />

        <View style={styles.group}>
          <SectionHeader title="Type" />
          {category ? (
            // A category's type never changes after creation (D-18, FR-CAT-04).
            <AppText accessibilityLabel={`Type, ${type === 'income' ? 'Income' : 'Expense'}`}>
              {type === 'income' ? 'Income' : 'Expense'}
            </AppText>
          ) : (
            <SegmentedControl
              options={TYPE_OPTIONS}
              value={type}
              onChange={(next) => setValue('type', next, { shouldDirty: true })}
              accessibilityLabel="Category type"
            />
          )}
        </View>

        <View style={styles.group}>
          <SectionHeader title="Icon" />
          <View style={styles.wrap}>
            {CATEGORY_ICONS.map((option) => (
              <IconChoice
                key={option}
                icon={option}
                selected={option === icon}
                onPress={() => setValue('icon', option, { shouldDirty: true })}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <SectionHeader title="Colour" />
          <View style={styles.wrap}>
            {CATEGORY_COLOR_TOKENS.map((option) => (
              <ColorSwatch
                key={option}
                color={option}
                selected={option === color}
                onPress={() => setValue('color', option, { shouldDirty: true })}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <SectionHeader title="Preview" />
          <Card style={styles.preview}>
            <CategoryIcon icon={visual.icon} color={visual.color} />
            <AppText>{name.trim() === '' ? 'Category name' : name}</AppText>
          </Card>
        </View>

        {editing ? (
          <View style={styles.group}>
            {editing.category.isArchived ? (
              <Button
                label="Restore"
                variant="secondary"
                disabled={busy}
                onPress={() => void run(onRestore, 'Category restored')}
              />
            ) : (
              <Button
                label="Archive"
                variant="secondary"
                disabled={busy}
                onPress={() => setConfirmingArchive(true)}
              />
            )}
            {blocked === null ? (
              <Button
                label="Delete"
                variant="destructive"
                disabled={busy}
                onPress={() => setConfirmingDelete(true)}
              />
            ) : (
              <AppText variant="caption" color="textSecondary">
                {blocked}
              </AppText>
            )}
          </View>
        ) : null}
      </Screen>

      {/* Every archive asks first (§3, D-64); with an active budget, §5.10's wording (D-83). */}
      <Dialog
        visible={confirmingArchive}
        title={`Archive '${category?.name ?? ''}'?`}
        message={
          editing?.hasActiveBudget
            ? `Archiving '${category?.name ?? ''}' will also end its monthly budget from this month. Continue?`
            : "It won't be offered for new transactions. Past transactions keep it, and you can restore it any time."
        }
        onDismiss={() => setConfirmingArchive(false)}
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingArchive(false) },
          {
            label: 'Archive',
            variant: 'primary',
            onPress: () => {
              setConfirmingArchive(false);
              void run(onArchive, 'Category archived');
            },
          },
        ]}
      />
      <Dialog
        visible={confirmingDelete}
        title={`Delete '${category?.name ?? ''}'?`}
        message={phoneOnly ? HELD_RECORD_MESSAGES.deleteMessage : "This can't be undone."}
        onDismiss={() => setConfirmingDelete(false)}
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingDelete(false) },
          {
            label: 'Delete',
            variant: 'destructive',
            onPress: () => {
              setConfirmingDelete(false);
              void run(
                onDelete,
                phoneOnly ? HELD_RECORD_MESSAGES.deletedToast : 'Category deleted',
                CATEGORY_DELETE_FAILED_MESSAGE,
              );
            },
          },
        ]}
      />
    </>
  );
}

function IconChoice({
  icon,
  selected,
  onPress,
}: {
  icon: IconName;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={categoryIconLabel(icon)}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
        },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={iconSize.nav} color={colors.textPrimary} />
    </Pressable>
  );
}

function ColorSwatch({
  color,
  selected,
  onPress,
}: {
  color: CategoryColorToken;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, categoryColors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={categoryColorLabel(color)}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        styles.swatch,
        {
          backgroundColor: categoryColors[color],
          borderColor: selected ? colors.textPrimary : 'transparent',
        },
        pressed && styles.pressed,
      ]}
    >
      {/* The checkmark shows the selection without relying on colour (§6). */}
      {selected ? <Icon name="checkmark" size={iconSize.nav} color={colors.surface} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choice: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.md,
    borderWidth: size.focusBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { borderRadius: radius.full },
  pressed: { opacity: opacity.pressed },
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
