import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors, useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Props = {
  children: ReactNode;
  scroll?: boolean;
  gradient?: boolean;
  padded?: boolean;
  contentStyle?: ViewStyle;
  edges?: boolean; // apply top safe-area padding
  bottomInset?: number; // extra bottom padding (e.g. for tab bar)
  header?: ReactNode; // static content pinned above the scroll area
};

/** Standard screen background — sand (light) / calm-night (dark). */
export function Screen({
  children,
  scroll = true,
  gradient = false,
  padded = true,
  contentStyle,
  edges = true,
  bottomInset = 0,
  header,
}: Props) {
  const colors = useColors();
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const pad: ViewStyle = {
    paddingTop: header ? 0 : edges ? insets.top : 0,
    paddingHorizontal: padded ? space.screenH : 0,
    paddingBottom: (padded ? 24 : 0) + bottomInset + insets.bottom,
  };

  const headerPad: ViewStyle = {
    paddingTop: edges ? insets.top : 0,
    paddingHorizontal: padded ? space.screenH : 0,
  };

  const Background = ({ children: c }: { children: ReactNode }) =>
    gradient ? (
      <LinearGradient
        colors={[colors.bgGradTop, colors.bgGradBottom]}
        style={StyleSheet.absoluteFill}
      >
        {c}
      </LinearGradient>
    ) : (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>{c}</View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Background>
        {header ? <View style={headerPad}>{header}</View> : null}
        {scroll ? (
          <ScrollView
            contentContainerStyle={[pad, contentStyle]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, pad, contentStyle]}>{children}</View>
        )}
      </Background>
    </View>
  );
}
