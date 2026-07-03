import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSSO, useSignIn } from '@clerk/clerk-expo';
import * as WebBrowser from 'expo-web-browser';
import { Apple } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { TideLockup } from '@/components/ui/Logo';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

WebBrowser.maybeCompleteAuthSession();

export default function Login() {
  const colors = useColors();
  const { signIn, setActive, isLoaded } = useSignIn();
  const { startSSOFlow } = useSSO();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!isLoaded) return;
    if (!email.includes('@') || password.length < 4) {
      setError("Check your password and try once more");
      setFailed(true);
      return;
    }
    setError('');
    setBusy(true);
    try {
      const attempt = await signIn.create({ identifier: email, password });
      if (attempt.status === 'complete') {
        await setActive({ session: attempt.createdSessionId });
        router.replace('/(tabs)');
      } else {
        setError('Could not sign in. Try again.');
        setFailed(true);
      }
    } catch (e: any) {
      setError(e?.errors?.[0]?.message ?? 'Check your password and try once more');
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const sso = useCallback(
    async (strategy: 'oauth_google' | 'oauth_apple') => {
      try {
        const { createdSessionId, setActive: setActiveSSO } = await startSSOFlow({ strategy });
        if (createdSessionId && setActiveSSO) {
          await setActiveSSO({ session: createdSessionId });
          router.replace('/(tabs)');
        }
      } catch (e: any) {
        setError(e?.errors?.[0]?.message ?? 'SSO failed. Try again.');
        setFailed(true);
      }
    },
    [startSSOFlow],
  );

  return (
    <Screen gradient>
      <View style={{ alignItems: 'center', marginTop: 24, marginBottom: 32 }}>
        <TideLockup size={44} />
      </View>

      <AppText variant="titleLg" style={{ marginBottom: 6 }}>
        Welcome back
      </AppText>
      <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
        Take a breath. Let's pick up where you left off.
      </AppText>

      {failed ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 11,
            backgroundColor: colors.terraBg,
            borderWidth: 1,
            borderColor: colors.terracotta,
            borderRadius: radius.input,
            padding: 14,
            marginBottom: 18,
          }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: colors.terracotta,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AppText weight={700} style={{ color: colors.onInk, fontSize: 14 }}>
              !
            </AppText>
          </View>
          <AppText variant="bodySm" weight={500} style={{ flex: 1, color: colors.terracotta }}>
            We couldn't find that combination. No rush — let's try again.
          </AppText>
        </View>
      ) : null}

      <View style={{ gap: 14 }}>
        <Input
          label="Email"
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Input
          label="Password"
          placeholder="••••••••"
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
        <Pressable onPress={() => router.push('/(auth)/reset-request')} style={{ alignSelf: 'flex-end' }}>
          <AppText variant="label" tone="dusk" weight={600}>
            Forgot password?
          </AppText>
        </Pressable>
      </View>

      <View style={{ marginTop: 24, gap: 12 }}>
        <Button title={failed ? 'Try again' : 'Log in'} onPress={submit} loading={busy} />
        {failed ? (
          <Pressable onPress={() => router.push('/(auth)/reset-request')} style={{ alignItems: 'center', marginTop: 4 }}>
            <AppText variant="bodySm" tone="dusk" weight={600}>
              Reset password instead
            </AppText>
          </Pressable>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: colors.hairline }} />
              <AppText variant="meta" tone="dim">
                or
              </AppText>
              <View style={{ flex: 1, height: 1, backgroundColor: colors.hairline }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SsoButton label="Apple" icon={<Apple size={18} color={colors.ink} />} onPress={() => sso('oauth_apple')} />
              <SsoButton label="Google" icon={<GoogleG />} onPress={() => sso('oauth_google')} />
            </View>
            <Pressable onPress={() => router.push('/(auth)/signup')} style={{ alignItems: 'center', marginTop: 8 }}>
              <AppText variant="bodySm" tone="muted">
                New here? <AppText variant="bodySm" tone="dusk" weight={600}>Create account</AppText>
              </AppText>
            </Pressable>
          </>
        )}
      </View>
    </Screen>
  );
}

function SsoButton({ label, icon, onPress }: { label: string; icon: React.ReactNode; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: colors.card,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        paddingVertical: 14,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {icon}
      <AppText variant="body" weight={600}>
        {label}
      </AppText>
    </Pressable>
  );
}

function GoogleG() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path
        fill="#4285F4"
        d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"
      />
      <Path
        fill="#34A853"
        d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"
      />
      <Path
        fill="#FBBC05"
        d="M11.69 28.18c-.44-1.32-.69-2.73-.69-4.18s.25-2.86.69-4.18v-5.7H4.34A21.99 21.99 0 0 0 2 24c0 3.55.85 6.91 2.34 9.88l7.35-5.7z"
      />
      <Path
        fill="#EA4335"
        d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"
      />
    </Svg>
  );
}
