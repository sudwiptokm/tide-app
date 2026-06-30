import { View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { AppText } from './Text';

type Kind = 'receive' | 'chipIn' | 'even';

type Props = {
  kind: Kind;
  label: string;
  small?: boolean;
};

/**
 * Soft money pill. sage = "to receive back", terracotta = "to chip in",
 * neutral = "all even". Never an alarming red.
 */
export function MoneyChip({ kind, label, small = false }: Props) {
  const colors = useColors();

  const bg: Record<Kind, string> = {
    receive: colors.sageBg,
    chipIn: colors.terraBg,
    even: colors.well,
  };
  const fg: Record<Kind, string> = {
    receive: colors.sage,
    chipIn: colors.terracotta,
    even: colors.muted,
  };

  return (
    <View
      style={{
        backgroundColor: bg[kind],
        borderRadius: radius.pill,
        paddingVertical: small ? 4 : 6,
        paddingHorizontal: small ? 10 : 12,
        alignSelf: 'flex-start',
      }}
    >
      <AppText
        variant={small ? 'meta' : 'label'}
        weight={600}
        style={{ color: fg[kind] }}
      >
        {label}
      </AppText>
    </View>
  );
}
