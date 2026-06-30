import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Sparkle } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';

export default function NewPassword() {
  const colors = useColors();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);

  const strength = useMemo(() => {
    let s = 0;
    if (pw.length >= 8) s++;
    if (/[A-Z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return s;
  }, [pw]);

  const labels = ['Too short', 'Weak', 'Okay', 'Good', 'Strong password'];
  const barColors = [colors.dim, colors.terracotta, colors.gold, colors.dusk, colors.sage];
  const match = pw.length > 0 && pw === confirm;

  return (
    <Screen gradient>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          backgroundColor: colors.sageBg,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 12,
          marginBottom: 18,
        }}
      >
        <Sparkle size={26} color={colors.sage} fill={colors.sage} />
      </View>
      <AppText variant="titleLg" style={{ marginBottom: 6 }}>
        Set a new password
      </AppText>
      <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
        Almost there — choose something only you'd know.
      </AppText>

      <View style={{ gap: 14 }}>
        <View style={{ gap: 9 }}>
          <Input
            label="New password"
            placeholder="••••••••"
            secureTextEntry={!show}
            value={pw}
            onChangeText={setPw}
            right={
              <Pressable onPress={() => setShow((s) => !s)} hitSlop={8}>
                <AppText variant="bodySm" tone="dusk" weight={600}>
                  {show ? 'Hide' : 'Show'}
                </AppText>
              </Pressable>
            }
          />
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 5,
                  borderRadius: 999,
                  backgroundColor: i < strength ? barColors[strength] : colors.well,
                }}
              />
            ))}
          </View>
          {pw.length > 0 ? (
            <AppText variant="meta" weight={600} style={{ color: barColors[strength] }}>
              {labels[strength]}
            </AppText>
          ) : null}
        </View>

        <View style={{ gap: 7 }}>
          <Input
            label="Confirm password"
            placeholder="••••••••"
            secureTextEntry
            value={confirm}
            onChangeText={setConfirm}
            error={confirm.length > 0 && !match ? 'Passwords don’t match yet.' : undefined}
            right={
              match ? (
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: colors.sage,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <AppText weight={700} style={{ color: colors.onSage, fontSize: 12 }}>
                    ✓
                  </AppText>
                </View>
              ) : undefined
            }
          />
          {match ? (
            <AppText variant="meta" weight={600} style={{ color: colors.sage }}>
              Passwords match
            </AppText>
          ) : null}
        </View>
      </View>

      <View style={{ marginTop: 24, gap: 12 }}>
        <Button title="Save new password" onPress={() => router.replace('/(auth)/reset-complete')} disabled={!match || strength < 2} />
        <AppText variant="bodySm" tone="dim" center>
          You'll be signed in automatically
        </AppText>
      </View>
    </Screen>
  );
}
