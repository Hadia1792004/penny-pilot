import { Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';

import { AppText, Button, Card, ErrorBanner, Screen, TextField } from '@/components/ui';
import { CLOUD_DATA_TEXT } from '@/constants/app';
import { EMAIL_RESEND_COOLDOWN_SECONDS, PASSWORD_MIN_LENGTH } from '@/constants/limits';
import { useCooldown } from '@/features/auth/hooks/useCooldown';
import { useAuth } from '@/providers/AuthProvider';
import { useProfile } from '@/providers/ProfileDatabaseProvider';
import { spacing } from '@/theme';
import { signInSchema, signUpSchema, type Credentials } from '@/validation/auth';

export type AccountMode = 'signIn' | 'signUp';
type Mode = AccountMode;

/**
 * Each mode is its own screen (D-124): its title and button, and a link to the other one. "Log in"
 * as on Welcome and Settings (D-121).
 */
const MODE_TEXT = {
  signIn: {
    title: 'Log in',
    switchLabel: "Don't have an account? Create account",
  },
  signUp: {
    title: 'Create account',
    switchLabel: 'Already have an account? Log in',
  },
} as const;

/** The privacy line under the form: the shared account-data text (D-124; earlier D-105, D-113). */
export const ACCOUNT_PRIVACY_LINE = CLOUD_DATA_TEXT;

type FormValues = { email: string; password: string };

type AccountFormProps = {
  /** The screen it opens as: Log in or Create account, from Welcome or Settings (D-121, D-124). */
  initialMode?: Mode;
  /**
   * Where a successful sign-in or sign-up lands once the account's database is open (D-122):
   * Settings when opened from Settings (D-105), Home when opened from Welcome (D-121).
   */
  arrival?: 'settings' | 'home';
};

/**
 * Account — log in or create an account (UI_UX_AND_BRANDING.md §5.13, FR-AUTH-01, D-105, D-124),
 * one form at a time with a link to the other. The form uses the service's own Zod schemas; a failure shows the service's fixed message in a banner
 * and keeps what was typed. Save cannot run twice at once. "Forgot password?" sends Firebase's
 * reset email and answers the same for every address (FR-AUTH-04, D-111). "Continue with Google"
 * shows only in a build with Google's native sign-in (FR-AUTH-02, D-130).
 */
export function AccountForm({ initialMode = 'signIn', arrival = 'settings' }: AccountFormProps) {
  const { expectSwitch, cancelSwitch } = useProfile();
  const { signIn, signUp, requestPasswordReset, signInWithGoogle, googleAvailable } = useAuth();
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
  const [googleBusy, setGoogleBusy] = useState(false);
  const busy = isSubmitting || googleBusy || done;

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
      const toast = signingIn ? 'Logged in' : 'Account created';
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

  // Google sign-in (D-130): the same switch and landing as the form; closing the picker shows nothing.
  const continueWithGoogle = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBanner(null);
    setGoogleBusy(true);
    expectSwitch(
      arrival === 'home'
        ? { route: '/', toast: 'Logged in', onboarding: 'complete' }
        : { route: '/settings', toast: 'Logged in' },
    );
    try {
      const result = await signInWithGoogle();
      if (result.ok) {
        setDone(true);
      } else {
        cancelSwitch();
        if (result.failure !== 'CANCELLED') setBanner(result.message);
      }
    } finally {
      submittingRef.current = false;
      setGoogleBusy(false);
    }
  };

  const signingUp = mode === 'signUp';
  const text = MODE_TEXT[mode];

  return (
    <Screen
      footer={<Button label={text.title} onPress={submit} loading={isSubmitting} disabled={busy} />}
    >
      <Stack.Screen options={{ title: text.title }} />
      {banner ? <ErrorBanner message={banner} /> : null}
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
            {`If an account exists for ${resetSentTo}, we sent a link to reset the password. Open it, set a new password, then log in here.`}
          </AppText>
        </Card>
      ) : null}
      {googleAvailable ? (
        <Button
          label="Continue with Google"
          variant="secondary"
          icon="logo-google"
          onPress={() => void continueWithGoogle()}
          loading={googleBusy}
          disabled={busy}
        />
      ) : null}
      <AppText variant="caption" color="textSecondary">
        {ACCOUNT_PRIVACY_LINE}
      </AppText>
      <Button
        label={text.switchLabel}
        variant="ghost"
        onPress={() => changeMode(signingUp ? 'signIn' : 'signUp')}
        disabled={busy}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sent: { gap: spacing.xs },
});
