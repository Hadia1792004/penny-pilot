import { useRef, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  AppText,
  Button,
  Card,
  ErrorBanner,
  Screen,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { APP_NAME } from '@/constants/app';
import { EMAIL_RESEND_COOLDOWN_SECONDS, PASSWORD_MIN_LENGTH } from '@/constants/limits';
import { useCooldown } from '@/features/auth/hooks/useCooldown';
import { useAuth } from '@/providers/AuthProvider';
import { useProfile } from '@/providers/ProfileDatabaseProvider';
import { spacing } from '@/theme';
import { signInSchema, signUpSchema, type Credentials } from '@/validation/auth';

export type AccountMode = 'signIn' | 'signUp';
type Mode = AccountMode;

const MODE_OPTIONS = [
  { value: 'signIn', label: 'Sign in' },
  { value: 'signUp', label: 'Create account' },
] as const;

/** The privacy line under the form, exactly as approved (D-105; provider named as approved in F2). */
export const ACCOUNT_PRIVACY_LINE = `Your email and password are sent to Firebase (Google), our account provider. When you're signed in, your transactions, budgets and categories are also kept in your ${APP_NAME} cloud copy (Firebase, Doha, Qatar).`;

type FormValues = { email: string; password: string };

type AccountFormProps = {
  /** The tab the form opens on: Welcome's Log in or Create account (D-121). */
  initialMode?: Mode;
  /**
   * Where a successful sign-in or sign-up lands once the account's database is open (D-122):
   * Settings when opened from Settings (D-105), Home when opened from Welcome (D-121).
   */
  arrival?: 'settings' | 'home';
};

/**
 * Account — sign in or create an account (UI_UX_AND_BRANDING.md §5.13, FR-AUTH-01, D-105). The
 * form uses the service's own Zod schemas; a failure shows the service's fixed message in a banner
 * and keeps what was typed. Save cannot run twice at once. "Forgot password?" sends Firebase's
 * reset email and answers the same for every address (FR-AUTH-04, D-111).
 */
export function AccountForm({ initialMode = 'signIn', arrival = 'settings' }: AccountFormProps) {
  const { expectSwitch, cancelSwitch } = useProfile();
  const { signIn, signUp, requestPasswordReset } = useAuth();
  const [mode, setModeState] = useState<Mode>(initialMode);
  // The resolver reads the current mode from a ref, so one form validates both ways; the ref is
  // only written here, never during render.
  const modeRef = useRef<Mode>(initialMode);
  const setMode = (next: Mode) => {
    modeRef.current = next;
    setModeState(next);
  };
  const resolver: Resolver<FormValues, unknown, Credentials> = (values, context, options) =>
    zodResolver(modeRef.current === 'signUp' ? signUpSchema : signInSchema)(
      values,
      context,
      options,
    );
  const {
    control,
    handleSubmit,
    clearErrors,
    getValues,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, Credentials>({
    defaultValues: { email: '', password: '' },
    resolver,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  // After a success the profile switches and this screen unmounts; until then nothing more runs.
  const [done, setDone] = useState(false);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [requestingReset, setRequestingReset] = useState(false);
  const resetCooldown = useCooldown(EMAIL_RESEND_COOLDOWN_SECONDS);
  const submittingRef = useRef(false);
  const busy = isSubmitting || done;

  const changeMode = (next: Mode) => {
    setMode(next);
    setBanner(null);
    setResetSentTo(null);
    clearErrors();
  };

  // Only the email is checked; the password field is left as it is.
  const forgotPassword = async () => {
    if (requestingReset || resetCooldown.remaining > 0) return;
    setBanner(null);
    if (!(await trigger('email'))) return;
    setRequestingReset(true);
    try {
      const result = await requestPasswordReset({ email: getValues('email') });
      if (result.ok) {
        setResetSentTo(result.email);
        resetCooldown.start();
      } else {
        setBanner(result.message);
      }
    } finally {
      setRequestingReset(false);
    }
  };

  const submit = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    void handleSubmit(async (credentials) => {
      setBanner(null);
      const signingIn = modeRef.current === 'signIn';
      const toast = signingIn ? 'Signed in' : 'Account created';
      // The switch to the account's database shows the toast and lands (D-122).
      expectSwitch(
        arrival === 'home'
          ? { route: '/', toast, onboarding: 'complete' }
          : { route: '/settings', toast },
      );
      const result = signingIn ? await signIn(credentials) : await signUp(credentials);
      if (result.ok) {
        setDone(true);
      } else {
        cancelSwitch();
        setBanner(result.message);
      }
    })().finally(() => {
      submittingRef.current = false;
    });
  };

  const signingUp = mode === 'signUp';

  return (
    <Screen
      footer={
        <Button
          label={signingUp ? 'Create account' : 'Sign in'}
          onPress={submit}
          loading={isSubmitting}
          disabled={busy}
        />
      }
    >
      {banner ? <ErrorBanner message={banner} /> : null}
      <SegmentedControl
        options={MODE_OPTIONS}
        value={mode}
        onChange={changeMode}
        accessibilityLabel="Sign in or create an account"
      />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label="Email"
            value={field.value}
            onChangeText={field.onChange}
            error={errors.email?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label="Password"
            value={field.value}
            onChangeText={field.onChange}
            error={errors.password?.message}
            helperText={signingUp ? `At least ${PASSWORD_MIN_LENGTH} characters.` : undefined}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete={signingUp ? 'new-password' : 'password'}
            trailingAction={{
              icon: showPassword ? 'eye-off-outline' : 'eye-outline',
              accessibilityLabel: showPassword ? 'Hide password' : 'Show password',
              onPress: () => setShowPassword((shown) => !shown),
            }}
          />
        )}
      />
      {signingUp ? null : (
        <Button
          label={
            resetCooldown.remaining > 0
              ? `Forgot password? (${resetCooldown.remaining} s)`
              : 'Forgot password?'
          }
          variant="ghost"
          onPress={() => void forgotPassword()}
          loading={requestingReset}
          disabled={busy || resetCooldown.remaining > 0}
        />
      )}
      {resetSentTo && !signingUp ? (
        <Card style={styles.sent} accessible accessibilityLiveRegion="polite">
          <AppText>
            {`If an account exists for ${resetSentTo}, we sent a link to reset the password. Open it, set a new password, then sign in here.`}
          </AppText>
        </Card>
      ) : null}
      <AppText variant="caption" color="textSecondary">
        {ACCOUNT_PRIVACY_LINE}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sent: { gap: spacing.xs },
});
