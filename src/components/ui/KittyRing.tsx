import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { Currency } from '@/data/types';
import { useCountUp } from '@/hooks/use-count-up';
import { useColors } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { money } from '@/lib/format';
import { AppText } from './Text';

type Props = {
  spent: number;
  total: number; // collected (kitty size)
  currency: Currency;
  size?: number;
};

/**
 * Hero ring: how much of the kitty is spent vs remaining.
 * Center shows the spent figure (count-up) with a "Spent" label and a
 * "{remaining} left" subline; the arc proportion is spent / total.
 */
export function KittyRing({ spent, total, currency, size = 220 }: Props) {
  const colors = useColors();
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const remaining = Math.max(total - spent, 0);
  const frac = total > 0 ? Math.min(spent / total, 1) : 0;

  const animatedSpent = useCountUp(spent);

  const low = total > 0 && remaining / total < 0.2;
  const arcColor = low ? colors.terracotta : colors.sage;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={arcColor}
          strokeOpacity={0.22}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={arcColor}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <AppText variant="meta" tone="muted" weight={700} style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>
        Spent
      </AppText>
      <AppText
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          fontFamily: fonts.display,
          fontSize: size * 0.2,
          lineHeight: size * 0.2 * 1.15,
          color: colors.ink,
          letterSpacing: -0.5,
          marginVertical: 2,
          maxWidth: size - stroke * 2 - 16,
          textAlign: 'center',
        }}
      >
        {money(animatedSpent, currency)}
      </AppText>
      <AppText variant="bodySm" weight={600} style={{ color: low ? colors.terracotta : colors.sage }}>
        {money(remaining, currency)} left
      </AppText>
    </View>
  );
}
