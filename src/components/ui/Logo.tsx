import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useColors } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { AppText } from './Text';

/**
 * The Horizon mark — per design handoff: a soft sand-green disc (#EAF0EA) with
 * an inset hairline, holding two smooth waves. Waterline just above centre,
 * front wave solid sage, back wave a darker sage at 45%. Disc clips the waves.
 */
export function TideMark({ size = 44 }: { size?: number }) {
  const front = '#4F7E63';
  const back = '#46785C';

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#EAF0EA',
        overflow: 'hidden',
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* back wave (45%) — crest above centre */}
        <Path d="M0 44 Q 25 32 50 44 T 100 44 V100 H0 Z" fill={back} opacity={0.45} />
        {/* front wave (solid) — waterline at disc centre */}
        <Path d="M0 50 Q 25 38 50 50 T 100 50 V100 H0 Z" fill={front} />
      </Svg>
      {/* inset hairline as overlay so it doesn't shrink the wave svg */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: 'rgba(59,62,71,0.10)',
        }}
      />
    </View>
  );
}

/** Mark + Fraunces lowercase wordmark, horizontal. */
export function TideLockup({ size = 32 }: { size?: number }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <TideMark size={size} />
      <AppText
        style={{
          fontFamily: fonts.display,
          fontSize: size * 0.86,
          lineHeight: size * 0.96,
          color: colors.ink,
          letterSpacing: -0.6,
        }}
      >
        tide
      </AppText>
    </View>
  );
}
