import { ActivityIndicator, Pressable, View, type ViewStyle } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius, type as typeScale } from '@/theme/tokens';
import { AppText } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'sage' | 'terracotta';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  fullWidth = true,
  icon,
  style,
}: Props) {
  const colors = useColors();

  const bg: Record<Variant, string> = {
    primary: colors.primaryBg,
    secondary: colors.card,
    ghost: 'transparent',
    sage: colors.sage,
    terracotta: colors.terracotta,
  };
  const fg: Record<Variant, string> = {
    primary: colors.primaryText,
    secondary: colors.ink,
    ghost: colors.ink,
    sage: colors.onSage,
    terracotta: colors.onInk,
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: bg[variant],
          borderRadius: radius.pill,
          paddingVertical: 15,
          paddingHorizontal: 22,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          minHeight: 52,
          alignSelf: fullWidth ? 'stretch' : 'auto',
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: colors.cardBorder,
          opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg[variant]} />
      ) : (
        <>
          {icon ? <View>{icon}</View> : null}
          <AppText
            style={{
              fontFamily: fonts.uiSemibold,
              fontSize: typeScale.body,
              color: fg[variant],
            }}
          >
            {title}
          </AppText>
        </>
      )}
    </Pressable>
  );
}
