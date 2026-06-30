import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

export default function ResetRequest() {
  const colors = useColors();
  const [email, setEmail] = useState('');
  return (
    <Screen gradient>
      <BackButton />
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          backgroundColor: colors.duskBg,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 12,
          marginBottom: 18,
        }}
      >
        <AppText style={{ fontSize: 28 }}>🔒</AppText>
      </View>
      <AppText variant="titleLg" style={{ marginBottom: 6 }}>
        Reset your password
      </AppText>
      <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
        Pop in your email and we'll send a link to set a new one. Take your time.
      </AppText>
      <View style={{ gap: 14 }}>
        <Input
          label="Email"
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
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
          marginTop: 18,
        }}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: colors.sageBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText style={{ color: colors.sage, fontSize: 15 }}>♡</AppText>
        </View>
        <AppText variant="bodySm" tone="muted" style={{ flex: 1 }}>
          Your kitty and balances stay exactly where they are.
        </AppText>
      </View>

      <View style={{ marginTop: 24 }}>
        <Button
          title="Send reset link"
          onPress={() => router.push({ pathname: '/(auth)/reset-sent', params: { email } })}
        />
      </View>

      <Pressable onPress={() => router.replace('/(auth)/login')} style={{ alignItems: 'center', marginTop: 16 }}>
        <AppText variant="bodySm" tone="dusk" weight={600}>
          Back to log in
        </AppText>
      </Pressable>
    </Screen>
  );
}
