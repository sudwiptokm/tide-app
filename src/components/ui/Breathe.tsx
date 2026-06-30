import { useEffect, type ReactNode } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  children: ReactNode;
  /** scale at the start / rest of the loop */
  scaleFrom?: number;
  /** scale at the peak of the loop */
  scaleTo?: number;
  /** opacity at rest (defaults to no opacity change) */
  opacityFrom?: number;
  /** opacity at peak */
  opacityTo?: number;
  /** half-period in ms (full breathe cycle = 2× this) */
  duration?: number;
  /** stagger start, ms */
  delay?: number;
  style?: ViewStyle;
};

/**
 * Ambient "breathe" / ripple wrapper. Loops a gentle scale (and optional
 * opacity) on its children. Honors the reduce-motion setting: when on, it
 * snaps to the rest state and never animates.
 *
 * - Breathe (default): scaleFrom 1 → scaleTo ~1.04, no opacity change.
 * - Ripple: scaleFrom 1 → scaleTo ~1.15 with opacityFrom ~0.7 → opacityTo 0.
 */
export function Breathe({
  children,
  scaleFrom = 1,
  scaleTo = 1.04,
  opacityFrom,
  opacityTo,
  duration = 3000,
  delay = 0,
  style,
}: Props) {
  const { reduceMotion } = useTheme();
  const t = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(t);
      t.value = 0;
      return;
    }
    t.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.ease) }), -1, true),
    );
    return () => cancelAnimation(t);
  }, [reduceMotion, duration, delay, t]);

  const animatedStyle = useAnimatedStyle(() => {
    const scale = interpolate(t.value, [0, 1], [scaleFrom, scaleTo]);
    const hasOpacity = opacityFrom !== undefined && opacityTo !== undefined;
    return {
      transform: [{ scale }],
      ...(hasOpacity ? { opacity: interpolate(t.value, [0, 1], [opacityFrom!, opacityTo!]) } : {}),
    };
  });

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
