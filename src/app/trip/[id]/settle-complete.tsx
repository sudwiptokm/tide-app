import { useEffect } from 'react';
import { View, type DimensionValue } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useColors, useTheme } from '@/theme/ThemeProvider';

// Soft confetti petals that drift down from the top of the screen.
const PETALS = Array.from({ length: 14 });

export default function SettleComplete() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { reduceMotion } = useTheme();
  const breathe = useSharedValue(0);

  useEffect(() => {
    if (!reduceMotion) {
      breathe.value = withRepeat(
        withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      );
    }
  }, [reduceMotion]);

  // Inner filled circle breathes; ring follows in counterpoint.
  const innerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breathe.value * 0.05 }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breathe.value * 0.12 }],
    opacity: 0.45 + breathe.value * 0.25,
  }));

  const petalColors = [colors.sage, colors.gold, colors.dusk, colors.terracotta];

  return (
    <Screen gradient scroll={false} contentStyle={{ justifyContent: 'center', alignItems: 'center' }}>
      {/* Drifting petals — motion only */}
      {!reduceMotion ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '100%' }}>
          {PETALS.map((_, i) => (
            <Petal key={i} index={i} color={petalColors[i % petalColors.length]} />
          ))}
        </View>
      ) : null}

      {/* Breathing circle */}
      <View style={{ width: 200, height: 200, alignItems: 'center', justifyContent: 'center', marginBottom: 28 }}>
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: 150,
              height: 150,
              borderRadius: 75,
              borderWidth: 1.5,
              borderColor: colors.sage,
            },
            reduceMotion ? { opacity: 0.5 } : ringStyle,
          ]}
        />
        <Animated.View
          style={[
            {
              width: 104,
              height: 104,
              borderRadius: 52,
              backgroundColor: colors.sage,
              alignItems: 'center',
              justifyContent: 'center',
            },
            reduceMotion ? undefined : innerStyle,
          ]}
        >
          <Check size={48} color={colors.onSage} strokeWidth={2.5} />
        </Animated.View>
      </View>

      <AppText variant="titleLg" center style={{ marginBottom: 12 }}>
        Everyone's even
      </AppText>
      <AppText variant="body" tone="muted" center style={{ marginBottom: reduceMotion ? 0 : 14, maxWidth: 300, lineHeight: 24 }}>
        {reduceMotion
          ? 'All four transfers are settled. The numbers are handled.'
          : 'All four transfers are settled. Take a breath — the numbers are handled.'}
      </AppText>
      {!reduceMotion ? (
        <AppText variant="bodySm" weight={600} center style={{ color: colors.sage }}>
          breathe in · breathe out
        </AppText>
      ) : null}

      <View style={{ flex: 1, minHeight: 32 }} />

      <View style={{ alignSelf: 'stretch', gap: 6 }}>
        <Button title="View trip recap" onPress={() => router.replace(`/trip/${id}/recap`)} />
        <Button title="Back to trips" variant="ghost" onPress={() => router.replace('/(tabs)')} />
      </View>
    </Screen>
  );
}

function Petal({ index, color }: { index: number; color: string }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      index * 220,
      withRepeat(withTiming(1, { duration: 4200, easing: Easing.in(Easing.quad) }), -1, false),
    );
  }, []);
  // Spread petals horizontally across the screen, falling from above.
  const left = `${(index * 67) % 92 + 4}%` as DimensionValue;
  const drift = ((index % 3) - 1) * 24;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -40 + t.value * 620 },
      { translateX: t.value * drift },
      { rotate: `${t.value * 200}deg` },
    ],
    opacity: t.value < 0.85 ? 0.9 : (1 - t.value) / 0.15 * 0.9,
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', top: 0, left, width: 9, height: 13, borderRadius: 5, backgroundColor: color },
        style,
      ]}
    />
  );
}
