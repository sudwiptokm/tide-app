import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSignUp } from '@clerk/clerk-expo';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';

export default function SignUp() {
  const colors = useColors();
  const { signUp, isLoaded } = useSignUp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const strength = useMemo(() => {
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[0-9]/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    return s;
  }, [password]);

  const strengthLabels = ['', 'Weak', 'Okay', 'Good', 'Strong — nicely done'];
  const strengthColors = [colors.dim, colors.terracotta, colors.gold, colors.dusk, colors.sage];

  const submit = async () => {
    if (!isLoaded) return;
    setBusy(true);
    setError('');
    try {
      await signUp.create({ emailAddress: email, password, firstName: name });
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      router.push('/(auth)/verify');
    } catch (e: any) {
      setError(e?.errors?.[0]?.message ?? 'Could not create account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gradient>
      <BackButton />
      <AppText variant="titleLg" style={{ marginTop: 12, marginBottom: 6 }}>
        Create your account
      </AppText>
      <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
        A calmer way to share trip money.
      </AppText>

      <View style={{ gap: 14 }}>
        <Input label="Name" placeholder="Mara Okafor" value={name} onChangeText={setName} />
        <Input
          label="Email"
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <View style={{ gap: 9 }}>
          <Input
            label="Password"
            placeholder="Choose a password"
            secureTextEntry={!show}
            value={password}
            onChangeText={setPassword}
            error={error || undefined}
            right={
              <Pressable onPress={() => setShow((s) => !s)} hitSlop={8}>
                <AppText variant="bodySm" tone="dusk" weight={600}>
                  {show ? 'Hide' : 'Show'}
                </AppText>
              </Pressable>
            }
          />
          {password.length > 0 ? (
            <View style={{ gap: 7 }}>
              <View style={{ flexDirection: 'row', gap: 5 }}>
                {[0, 1, 2, 3].map((i) => (
                  <View
                    key={i}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 999,
                      backgroundColor: i < strength ? strengthColors[strength] : colors.well,
                    }}
                  />
                ))}
              </View>
              <AppText variant="meta" weight={600} style={{ color: strengthColors[strength] }}>
                {strengthLabels[strength]}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>

      <View style={{ marginTop: 24 }}>
        <Button title="Create account" onPress={submit} loading={busy} disabled={!name || !email || password.length < 8} />
      </View>

      <AppText variant="meta" tone="dim" center style={{ marginTop: 16 }}>
        By continuing you agree to our{' '}
        <AppText variant="meta" tone="dusk" weight={600}>
          Terms
        </AppText>{' '}
        &{' '}
        <AppText variant="meta" tone="dusk" weight={600}>
          Privacy
        </AppText>
      </AppText>

      <Pressable onPress={() => router.push('/(auth)/login')} style={{ alignItems: 'center', marginTop: 16 }}>
        <AppText variant="bodySm" tone="muted">
          Already have an account?{' '}
          <AppText variant="bodySm" tone="dusk" weight={600}>
            Log in
          </AppText>
        </AppText>
      </Pressable>
    </Screen>
  );
}
