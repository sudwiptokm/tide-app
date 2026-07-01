import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { AppText } from './Text';
import { fonts } from '@/theme/tokens';

export type Pos = { left?: number; right?: number; top?: number; bottom?: number };
export type BlobCfg = {
  size: number;
  c1: string;
  c2: string;
  organic?: boolean;
  pos?: Pos;
  dur: number;
  delay?: number;
  lift: number;
  scaleAmt?: number;
  opacity?: number;
};

export function BlobShape({
  size,
  c1,
  c2,
  organic,
  gid,
}: {
  size: number;
  c1: string;
  c2: string;
  organic?: boolean;
  gid: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={gid} cx="38%" cy="32%" r="80%">
          <Stop offset="0" stopColor={c1} />
          <Stop offset="1" stopColor={c2} />
        </RadialGradient>
      </Defs>
      {organic ? (
        <Path
          d="M50 3 C72 3 95 17 96 41 C97 64 86 93 57 96 C33 99 7 85 5 58 C3 33 17 3 50 3 Z"
          fill={`url(#${gid})`}
        />
      ) : (
        <Circle cx="50" cy="50" r="49" fill={`url(#${gid})`} />
      )}
    </Svg>
  );
}

export function Blob({
  cfg,
  gid,
  reduceMotion,
  children,
}: {
  cfg: BlobCfg;
  gid: string;
  reduceMotion: boolean;
  children?: React.ReactNode;
}) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) {
      v.value = withDelay(
        cfg.delay ?? 0,
        withRepeat(withTiming(1, { duration: cfg.dur, easing: Easing.inOut(Easing.ease) }), -1, true),
      );
    }
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -cfg.lift * v.value }, { scale: 1 + (cfg.scaleAmt ?? 0) * v.value }],
  }));
  return (
    <Animated.View
      style={[
        cfg.pos ? { position: 'absolute', ...cfg.pos } : null,
        {
          width: cfg.size,
          height: cfg.size,
          opacity: cfg.opacity ?? 1,
          shadowColor: 'rgba(70,100,84,0.4)',
          shadowOffset: { width: 0, height: 16 },
          shadowOpacity: 0.5,
          shadowRadius: 18,
          elevation: 6,
        },
        style,
      ]}
    >
      <BlobShape size={cfg.size} c1={cfg.c1} c2={cfg.c2} organic={cfg.organic} gid={gid} />
      {children}
    </Animated.View>
  );
}

/** A blob with a centred glyph (e.g. a £ coin). */
export function CoinBlob({
  cfg,
  gid,
  reduceMotion,
  label,
}: {
  cfg: BlobCfg;
  gid: string;
  reduceMotion: boolean;
  label: string;
}) {
  return (
    <Blob cfg={cfg} gid={gid} reduceMotion={reduceMotion}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <AppText
          style={{
            color: '#FBF7F0',
            fontSize: cfg.size * 0.4,
            lineHeight: cfg.size * 0.4,
            fontFamily: fonts.display,
            includeFontPadding: false,
          }}
        >
          {label}
        </AppText>
      </View>
    </Blob>
  );
}
