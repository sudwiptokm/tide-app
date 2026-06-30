import { type ReactNode } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';

import { useColors, useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Props = {
  children: ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  padded?: boolean;
  elevated?: boolean;
};

export function Card({ children, style, onPress, padded = true, elevated = false }: Props) {
  const colors = useColors();
  const { isDark } = useTheme();

  const base: ViewStyle = {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: padded ? space.cardP : 0,
    ...(elevated
      ? {
          shadowColor: colors.shadowColor,
          shadowOffset: { width: 0, height: 18 },
          shadowOpacity: isDark ? 0.5 : 1,
          shadowRadius: 30,
          elevation: 8,
        }
      : {}),
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [base, pressed && { opacity: 0.85 }, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[base, style]}>{children}</View>;
}
