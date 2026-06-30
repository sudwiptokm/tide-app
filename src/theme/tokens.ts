/**
 * Tide design tokens — from the design handoff.
 * Two palettes: light ("sand") and dark ("calm night").
 * Money is framed softly: sage = "to receive back", terracotta = "to chip in".
 */

export type ColorTokens = {
  bg: string;
  bgGradTop: string;
  bgGradBottom: string;
  card: string;
  cardBorder: string;
  well: string;
  ink: string;
  onInk: string;
  sage: string;
  sageBg: string;
  onSage: string;
  terracotta: string;
  terraBg: string;
  dusk: string;
  duskBg: string;
  gold: string;
  muted: string;
  dim: string;
  hairline: string;
  // primary CTA (differs by theme)
  primaryBg: string;
  primaryText: string;
  // tab bar
  tabBar: string;
  // shadow
  shadowColor: string;
};

export const lightColors: ColorTokens = {
  bg: '#F4EEE3',
  bgGradTop: '#EFE7DA',
  bgGradBottom: '#F4EEE3',
  card: '#FCF8F2',
  cardBorder: 'rgba(59,62,71,0.08)',
  well: '#EFE7DA',
  ink: '#3B3E47',
  onInk: '#FBF7F0',
  sage: '#4F7E63',
  sageBg: '#E3EEE7',
  onSage: '#FBF7F0',
  terracotta: '#B0623C',
  terraBg: '#F4E1D5',
  dusk: '#5E739A',
  duskBg: '#E6EBF3',
  gold: '#B68F38',
  muted: '#74766F',
  dim: '#9A978F',
  hairline: 'rgba(59,62,71,0.08)',
  primaryBg: '#3B3E47',
  primaryText: '#FBF7F0',
  tabBar: 'rgba(252,248,242,0.92)',
  shadowColor: 'rgba(40,42,60,0.16)',
};

export const darkColors: ColorTokens = {
  bg: '#141A26',
  bgGradTop: '#172033',
  bgGradBottom: '#141A26',
  card: '#1E2533',
  cardBorder: 'rgba(255,255,255,0.07)',
  well: '#0F141E',
  ink: '#ECEAE2',
  onInk: '#141A26',
  sage: '#7FB496',
  sageBg: '#1E3A2E',
  onSage: '#10251A',
  terracotta: '#D58E68',
  terraBg: '#33231B',
  dusk: '#94A8CB',
  duskBg: '#222C3F',
  gold: '#CDA85A',
  muted: '#9DA3B0',
  dim: '#6C7282',
  hairline: 'rgba(255,255,255,0.07)',
  primaryBg: '#7FB496',
  primaryText: '#10251A',
  tabBar: 'rgba(30,37,51,0.92)',
  shadowColor: 'rgba(20,24,38,0.4)',
};

/** Fraunces (serif) for display + all money. Figtree for UI. */
export const fonts = {
  ui: 'Figtree_400Regular',
  uiMedium: 'Figtree_500Medium',
  uiSemibold: 'Figtree_600SemiBold',
  uiBold: 'Figtree_700Bold',
  display: 'Fraunces_600SemiBold',
};

export const type = {
  hero: 44,
  title: 26,
  titleLg: 30,
  section: 22,
  body: 15,
  bodySm: 14,
  label: 12,
  meta: 11,
  nav: 10,
};

export const radius = {
  card: 20,
  sheet: 22,
  input: 14,
  pill: 999,
};

export const space = {
  screenH: 20,
  cardP: 15,
  gap: 14,
};

export const categoryColors: Record<string, string> = {
  Stay: '#5E739A',
  Activity: '#B0623C',
  Food: '#4F7E63',
  Travel: '#B68F38',
};
