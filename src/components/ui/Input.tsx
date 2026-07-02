import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius, type as typeScale } from '@/theme/tokens';
import { AppText } from './Text';

type Props = TextInputProps & {
  label?: string;
  error?: string;
  right?: React.ReactNode;
};

export function Input({ label, error, right, style, ...rest }: Props) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: 7 }}>
      {label ? (
        <AppText variant="label" tone="muted" weight={600}>
          {label}
        </AppText>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.card,
          borderRadius: radius.input,
          borderWidth: 1,
          borderColor: error ? colors.terracotta : focused ? colors.dusk : colors.cardBorder,
          paddingHorizontal: 14,
          paddingVertical: 14,
        }}
      >
        <TextInput
          placeholderTextColor={colors.dim}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            {
              flex: 1,
              fontFamily: fonts.ui,
              fontSize: typeScale.body,
              lineHeight: typeScale.body * 1.3,
              color: colors.ink,
              paddingVertical: 0,
              includeFontPadding: false,
            },
            style,
          ]}
          {...rest}
        />
        {right}
      </View>
      {error ? (
        <AppText variant="meta" style={{ color: colors.terracotta }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
