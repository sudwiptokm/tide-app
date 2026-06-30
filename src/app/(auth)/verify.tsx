import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSignUp } from '@clerk/clerk-expo';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

export default function Verify() {
  const colors = useColors();
  const { signUp, setActive, isLoaded } = useSignUp();
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [seconds, setSeconds] = useState(30);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refs = useRef<(TextInput | null)[]>([]);

  const verify = async () => {
    if (!isLoaded) return;
    setBusy(true);
    setError('');
    try {
      const attempt = await signUp.attemptEmailAddressVerification({ code: code.join('') });
      if (attempt.status === 'complete') {
        await setActive({ session: attempt.createdSessionId });
        router.replace('/(tabs)');
      } else {
        setError('That code did not verify. Try again.');
      }
    } catch (e: any) {
      setError(e?.errors?.[0]?.message ?? 'Invalid code.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!isLoaded) return;
    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setSeconds(30);
    } catch {}
  };

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const set = (i: number, v: string) => {
    const d = v.replace(/[^0-9]/g, '').slice(-1);
    const nextCode = [...code];
    nextCode[i] = d;
    setCode(nextCode);
    if (d && i < 5) refs.current[i + 1]?.focus();
  };

  const filled = code.every((c) => c !== '');
  const email = signUp?.emailAddress ?? 'your email';
  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <Screen gradient scroll={false}>
      <BackButton />

      <View style={{ flex: 1, alignItems: 'center', paddingTop: 28 }}>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: colors.duskBg,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 28,
          }}
        >
          <AppText style={{ fontSize: 32 }}>🔑</AppText>
        </View>

        <AppText variant="titleLg" center style={{ marginBottom: 10 }}>
          Verify it's you
        </AppText>
        <AppText variant="body" tone="muted" center style={{ marginBottom: 28 }}>
          Enter the 6-digit code we sent to{'\n'}
          <AppText variant="body" weight={600}>
            {email}
          </AppText>
        </AppText>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginBottom: 20 }}>
          {code.map((c, i) => (
            <TextInput
              key={i}
              ref={(r) => {
                refs.current[i] = r;
              }}
              value={c}
              onChangeText={(v) => set(i, v)}
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === 'Backspace' && !c && i > 0) refs.current[i - 1]?.focus();
              }}
              keyboardType="number-pad"
              maxLength={1}
              style={{
                width: 48,
                height: 58,
                borderRadius: radius.input,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: c ? colors.dusk : colors.cardBorder,
                textAlign: 'center',
                fontFamily: fonts.display,
                fontSize: 24,
                color: colors.ink,
              }}
            />
          ))}
        </View>

        {seconds > 0 ? (
          <AppText variant="bodySm" tone="muted" center>
            Didn't get a code?{' '}
            <AppText variant="bodySm" tone="dim" weight={600}>
              Resend in {mmss}
            </AppText>
          </AppText>
        ) : (
          <Pressable onPress={resend}>
            <AppText variant="bodySm" tone="dusk" weight={600}>
              Resend code
            </AppText>
          </Pressable>
        )}

        {error ? (
          <AppText variant="meta" style={{ color: colors.terracotta, marginTop: 12 }} center>
            {error}
          </AppText>
        ) : null}
      </View>

      <View style={{ gap: 14 }}>
        <Button title="Verify" onPress={verify} loading={busy} disabled={!filled} />
        <Pressable onPress={() => router.back()} style={{ alignItems: 'center' }}>
          <AppText variant="bodySm" tone="dusk" weight={600}>
            Use a different email
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}
