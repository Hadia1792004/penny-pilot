import { router } from 'expo-router';

import { AppText, Card, ListRow, Screen } from '@/components/ui';
import { APP_VERSION } from '@/constants/app';
import { useToast } from '@/providers/ToastProvider';

/**
 * Settings — UI_UX_AND_BRANDING.md §5.8. Theme selection and Reset all data arrive in Phase 7;
 * Export CSV (stretch) stays hidden until implemented. Developer → Diagnostics shows only in
 * development builds (§5.8, §5.12).
 */
export default function SettingsScreen() {
  const { showToast } = useToast();

  return (
    <Screen title="Settings">
      <AppText variant="label" color="textSecondary">
        Appearance
      </AppText>
      <Card>
        <ListRow icon="contrast-outline" label="Theme" value="System" />
      </Card>

      <AppText variant="label" color="textSecondary">
        Data
      </AppText>
      <Card>
        <ListRow
          icon="pricetags-outline"
          label="Manage categories"
          onPress={() => router.push('/categories')}
        />
        <ListRow
          icon="trash-outline"
          label="Reset all data"
          destructive
          onPress={() => showToast('Reset all data arrives in Phase 7.')}
        />
      </Card>

      <AppText variant="label" color="textSecondary">
        About
      </AppText>
      <Card>
        <ListRow
          icon="information-circle-outline"
          label="About Hisaab"
          onPress={() => router.push('/about')}
        />
        <ListRow icon="code-outline" label="Version" value={APP_VERSION} />
      </Card>

      {__DEV__ ? (
        <>
          <AppText variant="label" color="textSecondary">
            Developer
          </AppText>
          <Card>
            <ListRow
              icon="pulse-outline"
              label="Diagnostics"
              onPress={() => router.push('/diagnostics')}
            />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
