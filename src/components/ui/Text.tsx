import { Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { fonts, type as typeScale } from '@/theme/tokens';

type Variant =
  | 'hero'
  | 'title'
  | 'titleLg'
  | 'section'
  | 'body'
  | 'bodySm'
  | 'label'
  | 'meta'
  | 'nav'
  | 'money';

type Tone = 'ink' | 'muted' | 'dim' | 'sage' | 'terracotta' | 'dusk' | 'gold' | 'onInk';

type Props = TextProps & {
  variant?: Variant;
  tone?: Tone;
  weight?: 400 | 500 | 600 | 700;
  center?: boolean;
};

const fontForWeight: Record<number, string> = {
  400: fonts.ui,
  500: fonts.uiMedium,
  600: fonts.uiSemibold,
  700: fonts.uiBold,
};

export function AppText({
  variant = 'body',
  tone = 'ink',
  weight,
  center,
  style,
  ...rest
}: Props) {
  const colors = useColors();
  const base = variantStyles[variant];
  const isDisplay = variant === 'hero' || variant === 'money' || variant === 'titleLg';
  const fontFamily = isDisplay
    ? fonts.display
    : fontForWeight[weight ?? defaultWeight[variant]];

  return (
    <RNText
      style={[
        { fontFamily, color: colors[tone] },
        base,
        center && { textAlign: 'center' },
        style,
      ]}
      {...rest}
    />
  );
}

const defaultWeight: Record<Variant, number> = {
  hero: 600,
  title: 600,
  titleLg: 600,
  section: 600,
  body: 400,
  bodySm: 400,
  label: 500,
  meta: 500,
  nav: 500,
  money: 600,
};

const variantStyles: Record<Variant, TextStyle> = {
  hero: { fontSize: typeScale.hero, lineHeight: typeScale.hero * 1.1, letterSpacing: -0.5 },
  title: { fontSize: typeScale.title, lineHeight: typeScale.title * 1.15 },
  titleLg: { fontSize: typeScale.titleLg, lineHeight: typeScale.titleLg * 1.15 },
  section: { fontSize: typeScale.section, lineHeight: typeScale.section * 1.2 },
  body: { fontSize: typeScale.body, lineHeight: typeScale.body * 1.5 },
  bodySm: { fontSize: typeScale.bodySm, lineHeight: typeScale.bodySm * 1.5 },
  label: { fontSize: typeScale.label, lineHeight: typeScale.label * 1.4 },
  meta: { fontSize: typeScale.meta, lineHeight: typeScale.meta * 1.4 },
  nav: { fontSize: typeScale.nav, lineHeight: typeScale.nav * 1.3 },
  money: { fontSize: typeScale.body, letterSpacing: -0.2 },
};
