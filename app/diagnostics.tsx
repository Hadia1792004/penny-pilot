import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/common';
import { AppText, Button, Card, Dialog, ErrorBanner, Icon, Screen } from '@/components/ui';
import { getSchemaVersion } from '@/db/migrate';
import { expoSelfTestDatabase } from '@/dev/expoSelfTestDatabase';
import {
  countTestTransactions,
  removeTestTransactions,
  SeedError,
  seedTestTransactions,
  timeHistoryQueries,
  type QueryTiming,
} from '@/dev/historySeed';
import { LOAD_TARGET_MS, timeScreenLoads, type ScreenTimings } from '@/dev/screenTiming';
import { runSelfTests, type SelfTestReport } from '@/dev/selfTests';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';
import { iconSize, spacing, useTheme } from '@/theme';

/** Messages of the performance-data section (D-67). */
const SEED_MESSAGES = {
  ALREADY_SEEDED: 'Remove the test transactions first.',
  NO_ACTIVE_CATEGORIES: 'No active categories to use.',
  failed: 'Something went wrong. Please try again.',
} as const;

/** `1000` → `1,000`. */
const groupDigits = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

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
      <SectionHeader title="Database self-tests" />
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
        </>
      ) : null}

      <PerformanceData />
    </Screen>
  );
}

/**
 * Performance data (Phase 4 task 6, TC-HIS-12, D-62, D-67): adds or removes 1,000 marked test
 * transactions in the user's real data, and times the history query on them. "Time screen loads"
 * times every data screen's loader and a save against the NFR-17 targets (D-102, D-103).
 */
function PerformanceData() {
  const db = useDb();
  const { version, bump } = useDataVersion();
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [timing, setTiming] = useState<QueryTiming | null>(null);
  const [screenTimings, setScreenTimings] = useState<ScreenTimings | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  // Recounts after every committed write, including this section's own.
  useEffect(() => {
    let cancelled = false;
    countTestTransactions(db).then(
      (n) => {
        if (!cancelled) setCount(n);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [db, version]);

  const runAction = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setMessage(null);
    try {
      await work();
    } catch (error) {
      if (__DEV__) console.error('The performance data action failed.', error);
      setMessage(
        error instanceof SeedError && error.code !== 'NOT_DEVELOPMENT'
          ? SEED_MESSAGES[error.code]
          : SEED_MESSAGES.failed,
      );
    } finally {
      setBusy(false);
    }
  };

  const seed = () =>
    runAction(async () => {
      await seedTestTransactions(db);
      setTiming(null);
      setScreenTimings(null);
      bump();
    });
  const remove = () =>
    runAction(async () => {
      await removeTestTransactions(db);
      setTiming(null);
      setScreenTimings(null);
      bump();
    });
  const time = () => runAction(async () => setTiming(await timeHistoryQueries(db)));
  // The timing save is deleted again; the reload afterwards still re-reads every screen in case
  // a deletion failed (D-103).
  const timeScreens = () =>
    runAction(async () => {
      try {
        setScreenTimings(await timeScreenLoads(db));
      } finally {
        bump();
      }
    });

  return (
    <>
      <SectionHeader title="Performance data (TC-HIS-12, NFR-17)" />
      <AppText color="textSecondary">
        Adds or removes 1,000 marked test transactions in your real data, to test the history with
        many rows. Your own transactions are never removed.
      </AppText>
      <Card>
        <AppText>{`Test transactions: ${count === null ? '…' : groupDigits(count)}`}</AppText>
        {timing ? (
          <AppText>{`Slowest history query: ${timing.slowestMs} ms (${timing.runs} runs)`}</AppText>
        ) : null}
      </Card>
      {screenTimings ? <ScreenTimingResults timings={screenTimings} /> : null}
      {message ? <ErrorBanner message={message} /> : null}
      <Button
        label="Seed 1,000 test transactions"
        variant="secondary"
        onPress={() => void seed()}
        disabled={busy}
      />
      <Button
        label="Time history queries"
        variant="secondary"
        onPress={() => void time()}
        disabled={busy}
      />
      <Button
        label="Time screen loads"
        variant="secondary"
        onPress={() => void timeScreens()}
        disabled={busy}
      />
      <Button
        label="Remove test transactions"
        variant="destructive"
        onPress={() => setConfirmingRemove(true)}
        disabled={busy || !count}
      />
      <Dialog
        visible={confirmingRemove}
        title={`Remove ${groupDigits(count ?? 0)} test transactions?`}
        message="Your own transactions are not touched."
        onDismiss={() => setConfirmingRemove(false)}
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingRemove(false) },
          {
            label: 'Remove',
            variant: 'destructive',
            onPress: () => {
              setConfirmingRemove(false);
              void remove();
            },
          },
        ]}
      />
    </>
  );
}

type ScreenTimingResultsProps = { timings: ScreenTimings };

/** The slowest run of each timed item, with the verdict in words as well as numbers (NFR-10). */
function ScreenTimingResults({ timings }: ScreenTimingResultsProps) {
  const within = timings.items.filter((item) => item.withinTarget).length;
  return (
    <Card>
      <View accessible accessibilityRole="header">
        <AppText variant="label">
          {`${within} of ${timings.items.length} within ${LOAD_TARGET_MS} ms (${timings.rounds} runs each)`}
        </AppText>
      </View>
      {timings.items.map((item) => (
        <AppText key={item.label} color={item.withinTarget ? 'textPrimary' : 'error'}>
          {`${item.label}: ${item.slowestMs} ms — ${item.withinTarget ? 'within' : 'over'} ${LOAD_TARGET_MS} ms`}
        </AppText>
      ))}
    </Card>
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
