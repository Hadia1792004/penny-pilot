import { router } from 'expo-router';

import { Card, EmptyState, ListRow, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <Screen>
      <EmptyState
        icon="help-circle-outline"
        title="Page not found"
        message="This screen doesn't exist."
      />
      <Card>
        <ListRow icon="home-outline" label="Go to Home" onPress={() => router.replace('/')} />
      </Card>
    </Screen>
  );
}
