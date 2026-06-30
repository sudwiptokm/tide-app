import { Pressable, View } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { AppText } from './Text';

type Props<T extends string> = {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
};

export function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: colors.well,
        borderRadius: radius.pill,
        padding: 4,
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              paddingVertical: 9,
              alignItems: 'center',
              borderRadius: radius.pill,
              backgroundColor: active ? colors.card : 'transparent',
            }}
          >
            <AppText variant="label" weight={600} style={{ color: active ? colors.ink : colors.muted }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
