import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryIcon, SampleDataNote, SectionHeader } from '@/components/common';
import {
  AppText,
  Button,
  Card,
  Icon,
  Screen,
  SegmentedControl,
  TextField,
  type IconName,
} from '@/components/ui';
import { CATEGORY_ICONS, categoryIconLabel, type DefaultCategory } from '@/constants/categories';
import { CATEGORY_NAME_MAX_LENGTH } from '@/constants/limits';
import type { TransactionType } from '@/lib/money';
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

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;

const NEW_CATEGORY = {
  name: '',
  type: 'expense' as TransactionType,
  icon: CATEGORY_ICONS[0] ?? 'ellipsis-horizontal-circle-outline',
  color: CATEGORY_COLOR_TOKENS[0],
};

type CategoryFormProps = {
  /** The category being edited; omit for Add Category. Phase 2 can only edit defaults. */
  category?: DefaultCategory;
};

/**
 * Add / Edit Category form (UI_UX_AND_BRANDING.md §5.10), static in Phase 2: name with a 0/30
 * counter, type (add mode only), icon grid (the 13 default-category icons, D-46), 12 colour
 * swatches and a live preview. Saving, archiving and validation arrive in Phase 4.
 */
export function CategoryForm({ category }: CategoryFormProps) {
  const { showToast } = useToast();
  const editing = category !== undefined;
  const start = category ?? NEW_CATEGORY;
  const [name, setName] = useState(start.name);
  const [type, setType] = useState<TransactionType>(start.type);
  const [icon, setIcon] = useState<IconName>(start.icon);
  const [color, setColor] = useState<CategoryColorToken>(start.color);
  const later = (message: string) => () => showToast(message);

  return (
    <Screen
      footer={
        <>
          <Button label="Save" onPress={later('Saving categories arrives in Phase 4.')} />
          <SampleDataNote>Static form. Saving and validation arrive in Phase 4.</SampleDataNote>
        </>
      }
    >
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        showCounter
        autoCapitalize="words"
      />

      <View style={styles.group}>
        <SectionHeader title="Type" />
        {editing ? (
          // A category's type never changes after creation (D-18).
          <AppText accessibilityLabel={`Type, ${type === 'income' ? 'Income' : 'Expense'}`}>
            {type === 'income' ? 'Income' : 'Expense'}
          </AppText>
        ) : (
          <SegmentedControl
            options={TYPE_OPTIONS}
            value={type}
            onChange={setType}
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
              onPress={() => setIcon(option)}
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
              onPress={() => setColor(option)}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <SectionHeader title="Preview" />
        <Card style={styles.preview}>
          <CategoryIcon icon={icon} color={color} />
          <AppText>{name.trim() === '' ? 'Category name' : name}</AppText>
        </Card>
      </View>

      {editing ? (
        <View style={styles.group}>
          <Button
            label="Archive"
            variant="secondary"
            onPress={later('Archiving categories arrives in Phase 4.')}
          />
          {/* Every Phase 2 category is a default one, so Delete is never offered (D-20). */}
          <AppText variant="caption" color="textSecondary">
            Default categories can&apos;t be deleted, but you can archive them.
          </AppText>
        </View>
      ) : null}
    </Screen>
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
