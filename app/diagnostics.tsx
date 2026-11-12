import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, ErrorBanner, Icon, Screen } from '@/components/ui';
import { getSchemaVersion } from '@/db/migrate';
import { expoSelfTestDatabase } from '@/dev/expoSelfTestDatabase';
import { runSelfTests, type SelfTestReport } from '@/dev/selfTests';
import { useDb } from '@/providers/DatabaseProvider';
import { iconSize, spacing, useTheme } from '@/theme';

/**
 * Diagnostics (development only) — UI_UX_AND_BRANDING.md §5.12, TESTING_STRATEGY.md §4.4. In a
 * release build the route redirects to Home, so nothing is exposed there.
 */
export default function DiagnosticsScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Diagnostics />;
}

function Diagnostics() {
  const { colors } = useTheme();
  const db = useDb();
  const [schemaVersion, setSchemaVersion] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<SelfTestReport | null>(null);
  const [failed, setFailed] = useState(false);

  // Read-only: the user's database is only asked for its schema version.
  useEffect(() => {
    let cancelled = false;
    getSchemaVersion(db).then(
      (version) => {
        if (!cancelled) setSchemaVersion(version);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [db]);

  const run = useCallback(async () => {
    setRunning(true);
    setFailed(false);
    try {
      setReport(await runSelfTests(expoSelfTestDatabase()));
    } catch (error) {
      if (__DEV__) console.error('The self-tests could not run.', error);
      setFailed(true);
    } finally {
      setRunning(false);
    }
  }, []);

  return (
    <Screen>
      <AppText color="textSecondary">
        Runs the database checks on a separate temporary database, which is deleted afterwards. Your
        data is never touched.
      </AppText>
      <Card>
        <AppText>{`SQLite version: ${report?.sqliteVersion ?? 'run the tests to see'}`}</AppText>
        <AppText>{`Schema version: ${schemaVersion ?? '…'}`}</AppText>
      </Card>
      <Button label="Run database self-tests" onPress={run} loading={running} />
      {failed ? <ErrorBanner message="The self-tests could not run." onRetry={run} /> : null}

      {report ? (
        <>
          <View accessible accessibilityRole="header">
            <AppText variant="title">{`${report.passed}/${report.total} passed`}</AppText>
          </View>
          {report.cleanedUp ? null : (
            <ErrorBanner message="The temporary self-test file could not be deleted." />
          )}
          <Card>
            {report.results.map((result) => (
              <View
                key={result.id}
                accessible
                accessibilityLabel={`${result.id} ${result.name}, ${result.passed ? 'passed' : `failed: ${result.message ?? ''}`}`}
                style={styles.result}
              >
                <Icon
                  name={result.passed ? 'checkmark-circle' : 'close-circle'}
                  size={iconSize.tile}
                  color={result.passed ? colors.income : colors.error}
                />
                <View style={styles.resultText}>
                  <AppText variant="label">{`${result.id} ${result.name}`}</AppText>
                  <AppText variant="caption" color={result.passed ? 'textSecondary' : 'error'}>
                    {result.passed ? 'Passed' : `Failed: ${result.message ?? ''}`}
                  </AppText>
                </View>
              </View>
            ))}
          </Card>
          <AppText variant="caption" color="textSecondary">
            DEV-15 (reset) arrives with Reset all data in Phase 7.
          </AppText>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  result: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  resultText: { flex: 1, gap: spacing.xxs },
});
