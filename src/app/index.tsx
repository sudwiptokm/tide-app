import { useEffect } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@clerk/clerk-expo';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { TideMark } from '@/components/ui/Logo';
import { AppText } from '@/components/ui/Text';
import { fonts } from '@/theme/tokens';
import { useColors, useTheme } from '@/theme/ThemeProvider';

const DISC = 84;
const RING = 132; // static outline diameter around the disc
const RIPPLE_MS = 3400;

export default function Splash() {
  const colors = useColors();
  const { reduceMotion, isDark } = useTheme();
  const { isLoaded, isSignedIn } = useAuth();
  const fade = useSharedValue(0);

  useEffect(() => {
    fade.value = withTiming(1, { duration: 700 });
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const t = setTimeout(() => router.replace(isSignedIn ? '/(tabs)' : '/onboarding'), 2000);
    return () => clearTimeout(t);
  }, [isLoaded, isSignedIn]);

  const content = useAnimatedStyle(() => ({ opacity: fade.value }));
  const ringColor = isDark ? 'rgba(127,180,150,0.4)' : 'rgba(79,126,99,0.4)';
  const rippleColor = colors.sage;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ alignItems: 'center', gap: 24 }, content]}>
        {/* disc + static outline ring; ripple bloom layered on top when motion is on */}
        <View style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
          {/* persistent thin outline ring (all states) */}
          <View
            style={{
              position: 'absolute',
              width: RING,
              height: RING,
              borderRadius: RING / 2,
              borderWidth: 1.5,
              borderColor: ringColor,
            }}
          />
          {!reduceMotion && (
            <>
              <Ripple color={rippleColor} delay={0} />
              <Ripple color={rippleColor} delay={RIPPLE_MS / 3} />
              <Ripple color={rippleColor} delay={(RIPPLE_MS / 3) * 2} />
            </>
          )}
          <View
            style={{
              shadowColor: 'rgba(70,120,92,0.5)',
              shadowOffset: { width: 0, height: 14 },
              shadowOpacity: 0.55,
              shadowRadius: 24,
              elevation: 8,
            }}
          >
            <TideMark size={DISC} />
          </View>
        </View>
        <AppText
          style={{ fontFamily: fonts.display, fontSize: 46, lineHeight: 50, color: colors.ink, letterSpacing: -0.9 }}
        >
          tide
        </AppText>
        <AppText variant="bodySm" tone="muted" weight={500}>
          money, gently handled
        </AppText>
      </Animated.View>

      <View style={{ position: 'absolute', bottom: 54, alignItems: 'center' }}>
        {reduceMotion ? (
          // reduced-motion: a calm, static progress bar instead of pulsing dots
          <View style={{ width: 96, height: 5, borderRadius: 999, backgroundColor: colors.well, overflow: 'hidden' }}>
            <View style={{ width: '55%', height: '100%', borderRadius: 999, backgroundColor: colors.sage }} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 7 }}>
            <Dot color={colors.sage} delay={0} />
            <Dot color={colors.sage} delay={200} />
            <Dot color={colors.sage} delay={400} />
          </View>
        )}
      </View>
    </View>
  );
}

function Ripple({ color, delay }: { color: string; delay: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: RIPPLE_MS, easing: Easing.out(Easing.ease) }), -1, false),
    );
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.55 + v.value * (2.4 - 0.55) }],
    opacity: (1 - v.value) * 0.55,
  }));
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: RING,
          height: RING,
          borderRadius: RING / 2,
          borderWidth: 2,
          borderColor: color,
        },
        style,
      ]}
    />
  );
}

function Dot({ color, delay }: { color: string; delay: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.6 + v.value * 0.4 }],
    opacity: 0.4 + v.value * 0.6,
  }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }, style]} />;
}
