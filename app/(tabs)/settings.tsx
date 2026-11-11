import { router } from 'expo-router';

import { AppText, Card, ListRow, Screen } from '@/components/ui';
import { APP_VERSION } from '@/constants/app';

/** Settings — UI_UX_AND_BRANDING.md §5.8. Theme selection and reset arrive in Phase 7. */
export default function SettingsScreen() {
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
    </Screen>
  );
}
