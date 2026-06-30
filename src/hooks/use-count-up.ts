import { useEffect, useState } from 'react';
import {
  Easing,
  cancelAnimation,
  runOnJS,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';

/**
 * Count-up for hero money figures: 0 → value over 1.9s easeOutCubic.
 * Jumps straight to the final value when reduce-motion is on.
 */
export function useCountUp(value: number, duration = 1900): number {
  const { reduceMotion } = useTheme();
  const progress = useSharedValue(0);
  const [display, setDisplay] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value);
      return;
    }
    progress.value = 0;
    progress.value = withTiming(
      value,
      { duration, easing: Easing.out(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(setDisplay)(value);
      },
    );
    const id = setInterval(() => {
      setDisplay(progress.value);
    }, 16);
    const stop = setTimeout(() => clearInterval(id), duration + 50);
    return () => {
      clearInterval(id);
      clearTimeout(stop);
      cancelAnimation(progress);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduceMotion]);

  return display;
}
