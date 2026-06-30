import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MailCheck } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

export default function ResetSent() {
  const colors = useColors();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const target = email || 'your email';
  const [seconds, setSeconds] = useState(42);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <Screen gradient scroll={false} contentStyle={{ justifyContent: 'center' }}>
      <View style={{ alignItems: 'center' }}>
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: colors.duskBg,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 24,
          }}
        >
          <MailCheck size={40} color={colors.dusk} />
        </View>
        <AppText variant="title" center style={{ marginBottom: 10 }}>
          Check your inbox
        </AppText>
        <AppText variant="body" tone="muted" center style={{ marginBottom: 24, maxWidth: 300 }}>
          We've sent a reset link to{' '}
          <AppText variant="body" weight={600}>
            {target}
          </AppText>
          . It expires in 30 minutes — no rush.
        </AppText>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.cardBorder,
          borderRadius: radius.input,
          padding: 14,
          marginBottom: 28,
        }}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            backgroundColor: colors.sageBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText style={{ color: colors.sage, fontSize: 15 }}>↻</AppText>
        </View>
        <AppText variant="bodySm" tone="muted" style={{ flex: 1 }}>
          Didn't get it?{' '}
          <AppText variant="bodySm" tone="dim" weight={600}>
            Resend in {mmss}
          </AppText>
        </AppText>
      </View>

      <View style={{ gap: 12 }}>
        <Button title="Open mail app" onPress={() => Linking.openURL('message://')} />
        <Button title="Back to log in" variant="ghost" onPress={() => router.replace('/(auth)/login')} />
      </View>
    </Screen>
  );
}
