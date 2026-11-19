import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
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
import { PASSWORD_MIN_LENGTH } from '@/constants/limits';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import { spacing } from '@/theme';
import { signInSchema, signUpSchema, type Credentials } from '@/validation/auth';

type Mode = 'signIn' | 'signUp';

const MODE_OPTIONS = [
  { value: 'signIn', label: 'Sign in' },
  { value: 'signUp', label: 'Create account' },
] as const;

/** The privacy line under the form, exactly as approved (D-105; provider named as approved in F2). */
export const ACCOUNT_PRIVACY_LINE =
  'Your email and password are sent to Firebase (Google), our account provider. Your transactions stay on this phone.';

type FormValues = { email: string; password: string };

/**
 * Account — sign in or create an account (UI_UX_AND_BRANDING.md §5.13, FR-AUTH-01, D-105). The
 * form uses the service's own Zod schemas; a failure shows the service's fixed message in a banner
 * and keeps what was typed. Save cannot run twice at once.
 */
export function AccountForm() {
  const { showToast } = useToast();
  const { signIn, signUp } = useAuth();
  const [mode, setModeState] = useState<Mode>('signIn');
  // The resolver reads the current mode from a ref, so one form validates both ways; the ref is
  // only written here, never during render.
  const modeRef = useRef<Mode>('signIn');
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
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, Credentials>({
    defaultValues: { email: '', password: '' },
    resolver,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const busy = isSubmitting || done !== null;

  useEffect(() => {
    if (done === null) return;
    showToast(done);
    router.back();
  }, [done, showToast]);

  const changeMode = (next: Mode) => {
    setMode(next);
    setBanner(null);
    setSentTo(null);
    clearErrors();
  };

  const submit = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    void handleSubmit(async (credentials) => {
      setBanner(null);
      if (modeRef.current === 'signIn') {
        const result = await signIn(credentials);
        if (result.ok) setDone('Signed in');
        else setBanner(result.message);
        return;
      }
      const result = await signUp(credentials);
      if (!result.ok) {
        setBanner(result.message);
      } else if (result.needsConfirmation) {
        setSentTo(credentials.email);
        setMode('signIn');
        setValue('password', '');
      } else {
        setDone('Account created');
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
      {sentTo ? (
        <Card style={styles.sent}>
          <View accessible accessibilityRole="header">
            <AppText variant="title">Check your email</AppText>
          </View>
          <AppText>
            {`We sent a link to ${sentTo}. Open it to confirm your account, then sign in here.`}
          </AppText>
        </Card>
      ) : null}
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
      <AppText variant="caption" color="textSecondary">
        {ACCOUNT_PRIVACY_LINE}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sent: { gap: spacing.xs },
});
